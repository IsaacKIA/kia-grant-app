/**
 * Branded Executive Proposal Export Utility (Word .doc & Print-Ready PDF)
 *
 * Generates clean, institutional A4 proposal documents with KIA-Start Up Consult
 * letterhead, metadata summary, narrative sections, milestone budget table, and
 * supporting dossier compliance summary — zero external heavy dependencies.
 */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatParagraphs(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) {
    return '<p style="color:#64748b;font-style:italic;">[Section pending narrative entry]</p>';
  }
  return cleaned
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 10px;line-height:1.65;color:#1e293b;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
    .join('');
}

export function buildProposalDocumentHtml({
  application,
  grant,
  draft,
  budgetItems,
  caseDocs = [],
  currencySymbol = 'USD',
  officerName = 'KIA Grant Advisory Team'
}) {
  const totalBudget = (budgetItems || []).reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0
  );
  const dateStr = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const sections = [
    { title: '1. Executive Summary', body: draft?.executiveSummary },
    { title: '2. Problem Statement & Ghana / Africa Context', body: draft?.problemContext },
    { title: '3. Implementation Plan & Quarterly Milestones', body: draft?.implementationPlan },
    { title: '4. Impact Metrics & Post-Grant Sustainability', body: draft?.impactSustainability }
  ];

  const budgetRowsHtml = (budgetItems || [])
    .map((row, idx) => {
      const qty = Number(row.quantity) || 0;
      const unit = Number(row.unitCost) || 0;
      const sub = qty * unit;
      return `
        <tr>
          <td style="padding:8px 10px;border:1px solid #cbd5e1;">${idx + 1}</td>
          <td style="padding:8px 10px;border:1px solid #cbd5e1;font-weight:600;">${escapeHtml(row.category)}</td>
          <td style="padding:8px 10px;border:1px solid #cbd5e1;">${escapeHtml(row.description || '—')}</td>
          <td style="padding:8px 10px;border:1px solid #cbd5e1;text-align:right;">${qty}</td>
          <td style="padding:8px 10px;border:1px solid #cbd5e1;text-align:right;">${currencySymbol} ${unit.toLocaleString()}</td>
          <td style="padding:8px 10px;border:1px solid #cbd5e1;text-align:right;font-weight:700;">${currencySymbol} ${sub.toLocaleString()}</td>
        </tr>
      `;
    })
    .join('');

  const docsRowsHtml =
    caseDocs.length > 0
      ? caseDocs
          .map(
            (doc) => `
          <tr>
            <td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(doc.documentName)}</td>
            <td style="padding:6px 10px;border:1px solid #e2e8f0;">${escapeHtml(doc.category || 'Compliance')}</td>
            <td style="padding:6px 10px;border:1px solid #e2e8f0;text-transform:uppercase;font-size:11px;font-weight:700;color:${
              doc.status === 'verified' ? '#047857' : '#92400e'
            };">${escapeHtml(String(doc.status || 'pending').replace(/_/g, ' '))}</td>
          </tr>
        `
          )
          .join('')
      : '<tr><td colspan="3" style="padding:8px 10px;border:1px solid #e2e8f0;color:#64748b;">No supporting checklist attached.</td></tr>';

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(application?.applicationNumber || 'Proposal')} — ${escapeHtml(application?.clientName || 'KIA Client')}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: #0f172a; margin: 0; padding: 28px; background: #ffffff; font-size: 12.5px; }
    .container { max-width: 780px; margin: 0 auto; }
    .brand-bar { border-bottom: 3px solid #E5A00D; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; }
    .brand-title { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; color: #0f172a; }
    .brand-title span { color: #E5A00D; }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; background: #f8fafc; }
    .meta-table td { padding: 8px 12px; border: 1px solid #e2e8f0; font-size: 12px; }
    .section-heading { font-size: 14px; font-weight: 700; color: #0f172a; border-left: 4px solid #E5A00D; padding-left: 10px; margin: 22px 0 10px; text-transform: uppercase; letter-spacing: 0.03em; }
    table.data-table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
    table.data-table th { background: #0f172a; color: #ffffff; padding: 8px 10px; text-align: left; border: 1px solid #0f172a; }
    .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #cbd5e1; font-size: 10.5px; color: #64748b; text-align: center; }
    @media print { body { padding: 0; } .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="container">
    <div class="no-print" style="margin-bottom:18px;padding:10px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;display:flex;justify-content:space-between;align-items:center;font-size:12px;">
      <span><strong>Executive Proposal Preview</strong> &mdash; Use your browser Print dialog and select <em>Save as PDF</em>.</span>
      <button onclick="window.print()" style="background:#0f172a;color:#fff;border:none;padding:7px 14px;border-radius:6px;font-weight:600;cursor:pointer;">Print / Save PDF</button>
    </div>

    <div class="brand-bar">
      <div>
        <div class="brand-title"><span>KIA</span> | START UP CONSULT</div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">Grant Advisory &amp; Proposal Engineering Practice &middot; Accra, Ghana</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#b45309;">Grant Proposal Package</div>
        <div style="font-size:11.5px;font-weight:700;color:#0f172a;margin-top:2px;">${escapeHtml(application?.applicationNumber || '')}</div>
        <div style="font-size:11px;color:#64748b;">Prepared: ${escapeHtml(dateStr)}</div>
      </div>
    </div>

    <table class="meta-table">
      <tr>
        <td style="width:24%;font-weight:700;color:#475569;">Applicant Organization</td>
        <td style="width:26%;font-weight:700;color:#0f172a;">${escapeHtml(application?.clientName || '—')}</td>
        <td style="width:24%;font-weight:700;color:#475569;">Target Opportunity</td>
        <td style="width:26%;font-weight:700;color:#0f172a;">${escapeHtml(application?.grantTitle || '—')}</td>
      </tr>
      <tr>
        <td style="font-weight:700;color:#475569;">Funding Organization</td>
        <td>${escapeHtml(grant?.fundingOrganization || '—')}</td>
        <td style="font-weight:700;color:#475569;">Requested Grant Amount</td>
        <td style="font-weight:700;color:#047857;">${currencySymbol} ${totalBudget.toLocaleString()}</td>
      </tr>
      <tr>
        <td style="font-weight:700;color:#475569;">Funder Deadline</td>
        <td>${escapeHtml(application?.funderDeadline || 'Rolling')}</td>
        <td style="font-weight:700;color:#475569;">Prepared By</td>
        <td>${escapeHtml(officerName)}</td>
      </tr>
    </table>

    ${sections
      .map(
        (sec) => `
      <div class="section-heading">${escapeHtml(sec.title)}</div>
      ${formatParagraphs(sec.body)}
    `
      )
      .join('')}

    <div class="section-heading">5. Milestone Project Budget Schedule</div>
    <table class="data-table">
      <thead>
        <tr>
          <th style="width:5%;">#</th>
          <th style="width:22%;">Category</th>
          <th style="width:35%;">Deliverable / Line Item</th>
          <th style="width:8%;text-align:right;">Qty</th>
          <th style="width:15%;text-align:right;">Unit Cost</th>
          <th style="width:15%;text-align:right;">Line Total</th>
        </tr>
      </thead>
      <tbody>
        ${budgetRowsHtml}
        <tr style="background:#f8fafc;">
          <td colspan="5" style="padding:10px;border:1px solid #cbd5e1;text-align:right;font-weight:700;color:#0f172a;">TOTAL REQUESTED FUNDING</td>
          <td style="padding:10px;border:1px solid #cbd5e1;text-align:right;font-weight:800;font-size:13.5px;color:#0f172a;">${currencySymbol} ${totalBudget.toLocaleString()}</td>
        </tr>
      </tbody>
    </table>

    <div class="section-heading">6. Supporting Compliance Dossier Status</div>
    <table class="data-table">
      <thead>
        <tr>
          <th>Document</th>
          <th>Category</th>
          <th>Verification Status</th>
        </tr>
      </thead>
      <tbody>
        ${docsRowsHtml}
      </tbody>
    </table>

    <div class="footer">
      Prepared exclusively by KIA-START UP CONSULT (info@kiastartupconsult.com) &middot; Confidential Grant Submission Package
    </div>
  </div>
</body>
</html>`;
}

export function downloadProposalAsWord(params) {
  const html = buildProposalDocumentHtml(params);
  const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = String(params?.application?.applicationNumber || 'KIA-Proposal').replace(/[^a-zA-Z0-9_-]/g, '_');
  link.href = url;
  link.download = `${safeSlug}_${String(params?.application?.clientName || 'Client').replace(/[^a-zA-Z0-9_-]/g, '_')}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function openProposalPrintPdf(params) {
  const html = buildProposalDocumentHtml(params);
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Popup blocked by browser. Please allow popups for this site to print/save PDF.');
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function generateStructuredDraftOutline({ application, grant, totalBudget, currencySymbol }) {
  const client = application?.clientName || 'The applicant organization';
  const grantTitle = grant?.title || application?.grantTitle || 'this grant facility';
  const funder = grant?.fundingOrganization || 'the funding partner';
  const focus = grant?.donorFocus || 'inclusive economic growth, job creation, and sustainable community impact in Ghana and Africa';
  const amountStr = `${currencySymbol} ${(Number(totalBudget) || Number(application?.targetFundingAmount) || 50000).toLocaleString()}`;

  return {
    executiveSummary:
      `${client} respectfully requests ${amountStr} under the ${grantTitle} administered by ${funder}. ` +
      `This project directly advances ${funder}'s mandate (${focus}) by scaling verified operations in Ghana, strengthening local value chains, and creating measurable employment within 12 months.\n\n` +
      `Funds will be deployed under strict milestone governance with quarterly financial reporting, full statutory compliance (ORC/TIN/GRA), and measurable KPI tracking.`,
    problemContext:
      `Across Ghana and West Africa, high-potential enterprises in ${client}'s sector face persistent bottlenecks in working capital, modern equipment access, and structured market linkages. ` +
      `${client} is uniquely positioned to close this gap locally with an established operational footprint and proven customer demand, directly aligning with ${funder}'s priority focus on ${focus}.`,
    implementationPlan:
      `Q1 (Months 1–3): Procurement of core project equipment/inputs, vendor vetting, and baseline KPI verification.\n` +
      `Q2 (Months 4–6): Operational ramp-up, staff/beneficiary technical training, and initial market expansion.\n` +
      `Q3 (Months 7–9): Full capacity production/service delivery, mid-term financial audit, and quality assurance review.\n` +
      `Q4 (Months 10–12): Impact evaluation, sustainability handover, and final donor narrative & financial reconciliation report.`,
    impactSustainability:
      `Expected 12-month outcomes include measurable revenue expansion, direct job creation (prioritizing youth and women participation), and strengthened local supply-chain resilience. ` +
      `Post-grant sustainability is anchored in recurring commercial revenues generated by the grant-funded assets, ensuring ${client} operates independently well beyond the funding period.`
  };
}
