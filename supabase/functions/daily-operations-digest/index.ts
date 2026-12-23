import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function escapeHtml(value?: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function authorizeRequest(req: Request, mode: string): Promise<{ authorized: boolean; error?: string }> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const cronSecret = Deno.env.get('REMINDER_CRON_SECRET');

  const incomingCronSecret = req.headers.get('x-cron-secret') || '';
  if (mode === 'scheduled_digest' && cronSecret && incomingCronSecret && timingSafeEqual(incomingCronSecret, cronSecret)) {
    return { authorized: true };
  }

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return { authorized: false, error: 'Missing Authorization bearer token.' };
  }
  if (!supabaseUrl || !serviceRoleKey) {
    return { authorized: false, error: 'Server authentication is not configured.' };
  }

  const jwt = authHeader.slice(7).trim();
  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { data: userData, error: userErr } = await adminClient.auth.getUser(jwt);
  if (userErr || !userData?.user) {
    return { authorized: false, error: 'Invalid or expired authentication token.' };
  }

  const userId = userData.user.id;
  const userEmail = (userData.user.email || '').toLowerCase();

  const { data: staffRow, error: staffErr } = await adminClient
    .from('staff_users')
    .select('id, role, is_active')
    .or(`auth_user_id.eq.${userId},email.ilike.${userEmail}`)
    .eq('is_active', true)
    .maybeSingle();

  if (staffErr || !staffRow) {
    return { authorized: false, error: 'Forbidden: active KIA staff account required.' };
  }

  return { authorized: true };
}

async function sendDigestEmail(to: string[], subject: string, text: string, html: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') || 'KIA-Start Up Consult <notifications@kiastartupconsult.com>';

  if (!apiKey || to.length === 0) {
    return { status: 'skipped_no_provider_key', provider: 'resend' };
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from: fromEmail, to, subject, text, html })
  });

  const data = await resp.json();
  if (!resp.ok) {
    return { status: 'failed', provider: 'resend', error: data?.message || resp.statusText };
  }
  return { status: 'sent', provider: 'resend', messageId: data?.id };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = typeof body.mode === 'string' ? body.mode : 'manual_digest';

    const auth = await authorizeRequest(req, mode);
    if (!auth.authorized) {
      return new Response(JSON.stringify({ error: auth.error || 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    const [
      { data: cases = [] },
      { data: apps = [] },
      { data: docs = [] },
      { data: tasks = [] },
      { data: payments = [] },
      { data: settingsRow }
    ] = await Promise.all([
      supabase
        .from('cases')
        .select('id, case_number, status, last_activity_at, organizations(legal_name)')
        .not('status', 'in', '("closed","withdrawn")'),
      supabase
        .from('grant_applications')
        .select('id, application_number, status, funder_deadline, cases(organizations(legal_name)), grant_opportunities(title)')
        .not('status', 'in', '("submitted","awarded","rejected","closed","withdrawn")'),
      supabase
        .from('case_doc_requirements')
        .select('id, document_name, status, cases(case_number, organizations(legal_name))')
        .in('status', ['under_review', 'uploaded']),
      supabase
        .from('tasks')
        .select('id, title, due_date, priority, status')
        .not('status', 'in', '("completed","cancelled")'),
      supabase
        .from('payments')
        .select('id, amount, currency, status')
        .eq('status', 'pending_verification'),
      supabase
        .from('organization_settings')
        .select('digest_recipients')
        .eq('id', 'kia_default')
        .maybeSingle()
    ]);

    const stalledCases = (cases || [])
      .map((c: Record<string, unknown>) => {
        const lastTs = c.last_activity_at ? new Date(String(c.last_activity_at)).getTime() : now.getTime();
        const daysQuiet = Math.floor((now.getTime() - lastTs) / 86400000);
        const org = c.organizations as { legal_name?: string } | null;
        return {
          caseNumber: String(c.case_number || ''),
          clientName: org?.legal_name || 'Client',
          daysQuiet,
          severity: daysQuiet >= 14 ? 'CEO Escalation' : 'Warning'
        };
      })
      .filter((c) => c.daysQuiet >= 7)
      .sort((a, b) => b.daysQuiet - a.daysQuiet);

    const urgentDeadlines = (apps || [])
      .filter((a: Record<string, unknown>) => Boolean(a.funder_deadline))
      .map((a: Record<string, unknown>) => {
        const daysLeft = Math.ceil((new Date(String(a.funder_deadline)).getTime() - now.getTime()) / 86400000);
        const caseJoin = a.cases as { organizations?: { legal_name?: string } } | null;
        const grant = a.grant_opportunities as { title?: string } | null;
        return {
          applicationNumber: String(a.application_number || ''),
          clientName: caseJoin?.organizations?.legal_name || 'Client',
          grantTitle: grant?.title || 'Grant Application',
          deadline: String(a.funder_deadline),
          daysLeft
        };
      })
      .filter((a) => a.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const overdueTasks = (tasks || []).filter(
      (t: Record<string, unknown>) => t.due_date && String(t.due_date) < todayStr
    );

    const pendingReviewDocs = (docs || []).map((d: Record<string, unknown>) => {
      const c = d.cases as { case_number?: string; organizations?: { legal_name?: string } } | null;
      return {
        documentName: String(d.document_name || 'Document'),
        clientName: c?.organizations?.legal_name || 'Client',
        caseNumber: c?.case_number || ''
      };
    });

    const pendingPaymentsCount = (payments || []).length;

    const recipients: string[] = Array.isArray(body.recipients) && body.recipients.length > 0
      ? body.recipients
      : (settingsRow?.digest_recipients || ['info@kiastartupconsult.com']);

    const dateLabel = now.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Accra'
    });

    const subject = `KIA Morning Operations Brief — ${dateLabel} (${urgentDeadlines.length} Deadlines, ${stalledCases.length} Stalled)`;

    const textLines = [
      `KIA-START UP CONSULT — DAILY OPERATIONS BRIEF (${dateLabel})`,
      '',
      `SUMMARY:`,
      `- Upcoming/Overdue Grant Deadlines (<=14d): ${urgentDeadlines.length}`,
      `- Stalled Client Cases (>=7d quiet): ${stalledCases.length}`,
      `- Client Documents Waiting QA Review: ${pendingReviewDocs.length}`,
      `- Overdue Staff Tasks: ${overdueTasks.length}`,
      `- Payments Pending Finance Verification: ${pendingPaymentsCount}`,
      '',
      urgentDeadlines.length > 0
        ? `DEADLINE WATCH:\n${urgentDeadlines.map(d => `  • ${d.clientName} — ${d.grantTitle} (${d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d left`}, due ${d.deadline})`).join('\n')}`
        : 'DEADLINE WATCH: All active grant deadlines are safely outside 14 days.',
      '',
      stalledCases.length > 0
        ? `STALLED CASES:\n${stalledCases.map(c => `  • ${c.caseNumber} ${c.clientName} — ${c.daysQuiet} days quiet [${c.severity}]`).join('\n')}`
        : 'STALLED CASES: Zero stalled cases today.',
      '',
      'Open workspace: https://grantapp.kiastartupconsult.com/'
    ];
    const text = textLines.join('\n');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0f172a;color:#ffffff;padding:20px 24px;border-bottom:4px solid #E5A00D;">
          <div style="font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#E5A00D;font-weight:700;">KIA-START UP CONSULT</div>
          <h1 style="margin:6px 0 2px;font-size:20px;">Daily Morning Operations Brief</h1>
          <div style="font-size:12px;color:#cbd5e1;">${escapeHtml(dateLabel)} &middot; 07:30 GMT Radar</div>
        </div>
        <div style="padding:20px 24px;">
          <table style="width:100%;border-collapse:separate;border-spacing:8px 0;margin:0 -8px 20px;">
            <tr>
              <td style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#92400e;">${urgentDeadlines.length}</div>
                <div style="font-size:11px;color:#78350f;">Deadlines (&le;14d)</div>
              </td>
              <td style="background:#fff1f2;border:1px solid #fecdd3;border-radius:8px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#9f1239;">${stalledCases.length}</div>
                <div style="font-size:11px;color:#881337;">Stalled Cases</div>
              </td>
              <td style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#0f172a;">${pendingReviewDocs.length}</div>
                <div style="font-size:11px;color:#475569;">Docs in QA</div>
              </td>
              <td style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;text-align:center;">
                <div style="font-size:22px;font-weight:700;color:#0f172a;">${overdueTasks.length}</div>
                <div style="font-size:11px;color:#475569;">Overdue Tasks</div>
              </td>
            </tr>
          </table>

          <h3 style="font-size:13px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;margin:16px 0 8px;">Grant Deadlines (&le;14 Days)</h3>
          ${
            urgentDeadlines.length === 0
              ? '<p style="font-size:13px;color:#64748b;">No urgent grant deadlines within 14 days.</p>'
              : `<ul style="padding-left:18px;font-size:13px;line-height:1.6;">${urgentDeadlines
                  .map(
                    (d) =>
                      `<li><strong>${escapeHtml(d.clientName)}</strong> &mdash; ${escapeHtml(d.grantTitle)} (<strong>${
                        d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d left`
                      }</strong>, due ${escapeHtml(d.deadline)})</li>`
                  )
                  .join('')}</ul>`
          }

          <h3 style="font-size:13px;text-transform:uppercase;letter-spacing:0.06em;color:#475569;margin:16px 0 8px;">Stalled Client Cases (&ge;7 Days Quiet)</h3>
          ${
            stalledCases.length === 0
              ? '<p style="font-size:13px;color:#64748b;">All active client files have recent officer activity.</p>'
              : `<ul style="padding-left:18px;font-size:13px;line-height:1.6;">${stalledCases
                  .map(
                    (c) =>
                      `<li><strong>${escapeHtml(c.caseNumber)}</strong> ${escapeHtml(c.clientName)} &mdash; ${c.daysQuiet} days quiet (<em>${escapeHtml(c.severity)}</em>)</li>`
                  )
                  .join('')}</ul>`
          }

          <div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;text-align:center;">
            <a href="https://grantapp.kiastartupconsult.com/" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;">Open KIA Grant Workspace</a>
          </div>
        </div>
      </div>
    `;

    const delivery = await sendDigestEmail(recipients, subject, text, html);

    return new Response(
      JSON.stringify({
        generatedAt: now.toISOString(),
        mode,
        recipients,
        delivery,
        summary: {
          urgentDeadlinesCount: urgentDeadlines.length,
          stalledCasesCount: stalledCases.length,
          pendingReviewDocsCount: pendingReviewDocs.length,
          overdueTasksCount: overdueTasks.length,
          pendingPaymentsCount
        },
        urgentDeadlines,
        stalledCases,
        pendingReviewDocs
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message || 'Unexpected error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
