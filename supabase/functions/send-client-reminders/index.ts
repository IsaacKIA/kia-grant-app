import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';
const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const MAX_MANUAL_REMINDERS = 100;

function escapeHtml(value?: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost')) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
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

  // Allow scheduled_scan via shared cron secret
  const incomingCronSecret = req.headers.get('x-cron-secret') || '';
  if (mode === 'scheduled_scan' && cronSecret && incomingCronSecret && timingSafeEqual(incomingCronSecret, cronSecret)) {
    return { authorized: true };
  }

  // Otherwise require a valid Supabase Auth Bearer JWT belonging to an active staff user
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
    .select('id, is_active')
    .or(`auth_user_id.eq.${userId},email.ilike.${userEmail}`)
    .eq('is_active', true)
    .maybeSingle();

  if (staffErr || !staffRow) {
    return { authorized: false, error: 'Forbidden: active KIA staff account required.' };
  }

  return { authorized: true };
}

interface ReminderTarget {
  caseId: string;
  clientName: string;
  contactName?: string;
  email?: string;
  whatsappPhone?: string;
  reason: 'missing_documents' | 'expiring_upload_link';
  missingCount?: number;
  uploadUrl?: string;
  expiresAt?: string;
}

function normalizeGhanaPhone(phone?: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('0') && digits.length === 10) return `233${digits.slice(1)}`;
  return digits;
}

function buildReminderMessage(item: ReminderTarget): { subject: string; text: string; whatsappText: string; html: string } {
  const safeClientName = escapeHtml(item.clientName);
  const contactLabel = item.contactName || `${item.clientName} Team`;
  const safeContactLabel = escapeHtml(contactLabel);
  const safeUrl = sanitizeHttpUrl(item.uploadUrl);
  const waDivider = '────────────────────';
  const emailDivider = '----------------------------------------';
  const htmlLink = safeUrl
    ? `<p style="margin:16px 0;"><a href="${escapeHtml(safeUrl)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;">Open Secure Upload Portal</a></p>`
    : '<p>Please contact your KIA-Start Up Consult grant officer for your upload link.</p>';

  if (item.reason === 'expiring_upload_link') {
    const expiryLabel = item.expiresAt
      ? new Date(item.expiresAt).toLocaleString('en-GB', { timeZone: 'Africa/Accra', dateStyle: 'medium', timeStyle: 'short' })
      : 'within 24 hours';
    const subject = `Reminder: Secure Document Portal Link Expiring Soon (${item.clientName})`;
    const whatsappText = [
      '*KIA-START UP CONSULT*',
      '_Compliance & Documentation Desk_',
      waDivider,
      '',
      `Dear *${contactLabel}*,`,
      '',
      `For your security, your private KIA document upload link for *${item.clientName}* is scheduled to expire soon.`,
      '',
      '*Portal Access Notice*',
      `• *Organization:* ${item.clientName}`,
      `• *Link Expires:* ${expiryLabel}`,
      ...(safeUrl ? ['', '*Complete Your Upload Now*', safeUrl] : []),
      '',
      '*Next Step*',
      'Please upload any remaining files before expiry, or reply *"RENEW"* if you would like your officer to issue a fresh 72-hour secure link.',
      '',
      'Warm regards,',
      '*KIA-Start Up Consult*',
      '_Accra, Ghana · info@kiastartupconsult.com_'
    ].join('\n');

    const text = [
      'KIA-START UP CONSULT',
      'Compliance & Documentation Desk',
      emailDivider,
      '',
      `Dear ${contactLabel},`,
      '',
      `For your security, your private KIA document upload link for ${item.clientName} is scheduled to expire soon (${expiryLabel}).`,
      ...(safeUrl ? ['', 'COMPLETE YOUR UPLOAD NOW', safeUrl] : []),
      '',
      'NEXT STEP',
      'Please upload any remaining files before expiry, or reply "RENEW" if you would like your officer to issue a fresh 72-hour secure link.',
      '',
      'Warm regards,',
      'KIA-Start Up Consult',
      'Accra, Ghana | info@kiastartupconsult.com'
    ].join('\n');

    const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:580px;color:#0f172a;line-height:1.6;"><div style="border-bottom:3px solid #E5A00D;padding-bottom:10px;margin-bottom:16px;"><strong style="font-size:15px;">KIA-START UP CONSULT</strong><div style="font-size:12px;color:#64748b;">Compliance &amp; Documentation Desk</div></div><p>Dear <strong>${safeContactLabel}</strong>,</p><p>For your security, your private KIA document upload link for <strong>${safeClientName}</strong> is scheduled to expire soon (<strong>${escapeHtml(expiryLabel)}</strong>).</p>${htmlLink}<p>Please upload any remaining files before expiry, or reply if you would like a fresh 72-hour secure link.</p><p style="color:#475569;font-size:12px;margin-top:20px;">Warm regards,<br/><strong>KIA-Start Up Consult</strong><br/>Accra, Ghana &middot; info@kiastartupconsult.com</p></div>`;
    return { subject, text, whatsappText, html };
  }

  const countLabel = item.missingCount ? `${Number(item.missingCount)} mandatory document(s)` : 'mandatory compliance documents';
  const subject = `Action Required: ${countLabel} Pending for ${item.clientName}`;
  const whatsappText = [
    '*KIA-START UP CONSULT*',
    '_Compliance & Documentation Desk_',
    waDivider,
    '',
    `Dear *${contactLabel}*,`,
    '',
    `To keep your grant application moving smoothly for *${item.clientName}*, we kindly need *${countLabel}* uploaded to your compliance dossier.`,
    '',
    '*Dossier Status*',
    `• *Organization:* ${item.clientName}`,
    `• *Pending Items:* ${countLabel}`,
    '• *Status:* Awaiting Client Upload',
    ...(safeUrl ? ['', '*Secure Upload Portal*', safeUrl] : []),
    '',
    '*Next Step*',
    'Please upload clear PDF or photo copies via your secure portal link above. Reply here if you need assistance obtaining any document.',
    '',
    'Warm regards,',
    '*KIA-Start Up Consult*',
    '_Accra, Ghana · info@kiastartupconsult.com_'
  ].join('\n');

  const text = [
    'KIA-START UP CONSULT',
    'Compliance & Documentation Desk',
    emailDivider,
    '',
    `Dear ${contactLabel},`,
    '',
    `To keep your grant application moving smoothly for ${item.clientName}, we kindly need ${countLabel} uploaded to your compliance dossier.`,
    ...(safeUrl ? ['', 'SECURE UPLOAD PORTAL', safeUrl] : []),
    '',
    'NEXT STEP',
    'Please upload clear PDF or photo copies via your secure portal link above. Reply to this email if you need assistance obtaining any document.',
    '',
    'Warm regards,',
    'KIA-Start Up Consult',
    'Accra, Ghana | info@kiastartupconsult.com'
  ].join('\n');

  const html = `<div style="font-family:Inter,Arial,sans-serif;max-width:580px;color:#0f172a;line-height:1.6;"><div style="border-bottom:3px solid #E5A00D;padding-bottom:10px;margin-bottom:16px;"><strong style="font-size:15px;">KIA-START UP CONSULT</strong><div style="font-size:12px;color:#64748b;">Compliance &amp; Documentation Desk</div></div><p>Dear <strong>${safeContactLabel}</strong>,</p><p>To keep your grant application moving smoothly for <strong>${safeClientName}</strong>, we kindly need <strong>${escapeHtml(countLabel)}</strong> uploaded to your compliance dossier.</p>${htmlLink}<p>Please upload clear PDF or photo copies via your secure portal link above. Reply if you need assistance obtaining any document.</p><p style="color:#475569;font-size:12px;margin-top:20px;">Warm regards,<br/><strong>KIA-Start Up Consult</strong><br/>Accra, Ghana &middot; info@kiastartupconsult.com</p></div>`;
  return { subject, text, whatsappText, html };
}

async function sendEmailViaResend(to: string, subject: string, text: string, html: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail = Deno.env.get('RESEND_FROM_EMAIL') || 'KIA-Start Up Consult <notifications@kiastartupconsult.com>';

  if (!apiKey) {
    return { status: 'skipped_no_provider_key', provider: 'resend' };
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from: fromEmail, to: [to], subject, text, html })
  });

  const data = await resp.json();
  if (!resp.ok) {
    return { status: 'failed', provider: 'resend', error: data?.message || resp.statusText };
  }
  return { status: 'sent', provider: 'resend', messageId: data?.id };
}

async function sendWhatsAppMessage(phone: string, text: string) {
  const token = Deno.env.get('WHATSAPP_ACCESS_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  const normalized = normalizeGhanaPhone(phone);

  if (!token || !phoneNumberId || !normalized) {
    return { status: 'skipped_no_provider_key', provider: 'whatsapp_cloud' };
  }

  const resp = await fetch(`https://graph.facebook.com/v19.0/${phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalized,
      type: 'text',
      text: { body: text }
    })
  });

  const data = await resp.json();
  if (!resp.ok) {
    return { status: 'failed', provider: 'whatsapp_cloud', error: data?.error?.message || resp.statusText };
  }
  return { status: 'sent', provider: 'whatsapp_cloud', messageId: data?.messages?.[0]?.id };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const mode = typeof body.mode === 'string' ? body.mode : 'manual';

    const authCheck = await authorizeRequest(req, mode);
    if (!authCheck.authorized) {
      return new Response(
        JSON.stringify({ ok: false, error: authCheck.error || 'Unauthorized' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    const channels: string[] = Array.isArray(body.channels) ? body.channels : ['email', 'whatsapp'];
    let reminders: ReminderTarget[] = Array.isArray(body.reminders)
      ? body.reminders.slice(0, MAX_MANUAL_REMINDERS)
      : [];

    // Optional scheduled scan mode directly against Supabase tables
    if (body.mode === 'scheduled_scan' && reminders.length === 0) {
      const supabaseUrl = Deno.env.get('SUPABASE_URL');
      const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if (supabaseUrl && serviceRoleKey) {
        const adminClient = createClient(supabaseUrl, serviceRoleKey);
        const { data: openCases } = await adminClient
          .from('cases')
          .select('id, case_number, status, organizations(legal_name), contacts(full_name, email, phone_whatsapp, phone_primary)')
          .not('status', 'in', '(closed,withdrawn)');

        for (const c of openCases || []) {
          const contact = Array.isArray(c.contacts) ? c.contacts[0] : c.contacts;
          const org = Array.isArray(c.organizations) ? c.organizations[0] : c.organizations;
          if (contact?.email || contact?.phone_whatsapp || contact?.phone_primary) {
            reminders.push({
              caseId: c.id,
              clientName: org?.legal_name || c.case_number,
              contactName: contact?.full_name,
              email: contact?.email || undefined,
              whatsappPhone: contact?.phone_whatsapp || contact?.phone_primary || undefined,
              reason: 'missing_documents'
            });
          }
        }
      }
    }

    const results = [];
    let sentEmailCount = 0;
    let sentWhatsappCount = 0;

    for (const item of reminders) {
      const msg = buildReminderMessage(item);
      const delivery: Record<string, unknown> = {
        caseId: item.caseId,
        clientName: item.clientName,
        reason: item.reason
      };

      if (channels.includes('email') && item.email) {
        const emailRes = await sendEmailViaResend(item.email, msg.subject, msg.text, msg.html);
        if (emailRes.status === 'sent') sentEmailCount++;
        delivery.email = emailRes;
      }

      if (channels.includes('whatsapp') && item.whatsappPhone) {
        const waRes = await sendWhatsAppMessage(item.whatsappPhone, msg.whatsappText);
        if (waRes.status === 'sent') sentWhatsappCount++;
        delivery.whatsapp = waRes;
      }

      results.push(delivery);
    }

    return new Response(
      JSON.stringify({
        ok: true,
        processed: reminders.length,
        sentEmailCount,
        sentWhatsappCount,
        results
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ ok: false, error: (error as Error).message }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
