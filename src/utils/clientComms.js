/**
 * Branded Milestone Client Communications Helper (WhatsApp & Email)
 *
 * Centralizes all 10+ KIA-Start Up Consult client & internal WhatsApp/Email templates.
 * - `whatsappMessage`: Uses native WhatsApp formatting (*bold*, _italic_, `monospace`,
 *   clean divider, structured summary bullets, clear Next Step, official signature).
 * - `emailBody`: Clean plain-text executive formatting without raw WhatsApp asterisks.
 */

import { crmService } from '../services/crmService';
import { documentService } from '../services/documentService';

const WA_DIVIDER = '────────────────────';
const EMAIL_DIVIDER = '----------------------------------------';

export function normalizeGhanaWhatsAppPhone(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/[^\d]/g, '');
  if (!digits) return null;
  if (digits.startsWith('0') && digits.length === 10) return `233${digits.slice(1)}`;
  return digits;
}

export function getClientPortalLinkForCase(caseId) {
  if (!caseId) return '';
  try {
    const tokens = documentService.getAllTokens ? documentService.getAllTokens() : [];
    const now = new Date();
    const active = tokens
      .filter((t) => t.caseId === caseId && !t.isRevoked && (!t.expiresAt || new Date(t.expiresAt) > now))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))[0];
    if (!active) return '';
    if (active.uploadUrl) return active.uploadUrl;
    if (!active.token) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://grantapp.kiastartupconsult.com';
    return `${origin}/?portal=${encodeURIComponent(active.token)}`;
  } catch {
    return '';
  }
}

function buildExecutiveMessages({
  deskLabel = 'Grant Advisory & Readiness Desk',
  contactName,
  introWa,
  introEmail,
  summaryTitle,
  summaryRows = [],
  calloutTitle,
  calloutBodyWa,
  calloutBodyEmail,
  portalUrl,
  portalHeading = 'Track Your Live Progress',
  nextStepWa,
  nextStepEmail
}) {
  const waParts = [
    '*KIA-START UP CONSULT*',
    `_${deskLabel}_`,
    WA_DIVIDER,
    '',
    `Dear *${contactName}*,`,
    '',
    introWa
  ];

  const emailParts = [
    'KIA-START UP CONSULT',
    deskLabel,
    EMAIL_DIVIDER,
    '',
    `Dear ${contactName},`,
    '',
    introEmail
  ];

  if (summaryRows.length > 0) {
    waParts.push('', `*${summaryTitle}*`);
    emailParts.push('', `${summaryTitle.toUpperCase()}`);
    for (const row of summaryRows) {
      if (!row || !row.value) continue;
      const waVal = row.mono ? `\`${row.value}\`` : row.value;
      waParts.push(`• *${row.label}:* ${waVal}`);
      emailParts.push(`- ${row.label}: ${row.value}`);
    }
  }

  if (calloutTitle && calloutBodyWa) {
    waParts.push('', `*${calloutTitle}*`, calloutBodyWa);
    emailParts.push('', `${calloutTitle.toUpperCase()}`, calloutBodyEmail || calloutBodyWa);
  }

  if (portalUrl) {
    waParts.push('', `*${portalHeading}*`, portalUrl);
    emailParts.push('', `${portalHeading.toUpperCase()}`, portalUrl);
  }

  if (nextStepWa) {
    waParts.push('', '*Next Step*', nextStepWa);
    emailParts.push('', 'NEXT STEP', nextStepEmail || nextStepWa);
  }

  waParts.push(
    '',
    'Warm regards,',
    '*KIA-Start Up Consult*',
    '_Accra, Ghana · info@kiastartupconsult.com_'
  );

  emailParts.push(
    '',
    'Warm regards,',
    'KIA-Start Up Consult',
    'Accra, Ghana | info@kiastartupconsult.com'
  );

  return {
    whatsappMessage: waParts.join('\n'),
    emailBody: emailParts.join('\n')
  };
}

export function buildMilestoneClientUpdate({
  milestone,
  caseId,
  clientName,
  contactName,
  email,
  phone,
  documentName,
  rejectionReason,
  grantTitle,
  funderName,
  fundingRange,
  closingDate,
  matchScore,
  referenceNumber,
  invoiceNumber,
  amountLabel,
  dueDate,
  paymentDetails,
  missingCount,
  uploadUrl,
  expiresAt
}) {
  const caseObj = caseId ? crmService.getCases().find((c) => c.id === caseId) : null;
  const contact = caseObj?.primaryContact || {};
  const resolvedClient = clientName || caseObj?.tradingName || caseObj?.legalName || 'Valued Client';
  const resolvedContact = contactName || contact.fullName || `${resolvedClient} Team`;
  const resolvedEmail = email || contact.email || '';
  const resolvedPhone = phone || contact.whatsapp || contact.phone || '';
  const portalUrl = uploadUrl || getClientPortalLinkForCase(caseId);

  let subject = `Grant Advisory Update — ${resolvedClient}`;
  let formatted;

  switch (milestone) {
    case 'grant_matched':
      subject = `Eligible Grant Opportunity Identified: ${grantTitle || 'New Funding'} (${resolvedClient})`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Grant Intelligence & Matching Desk',
        contactName: resolvedContact,
        introWa: `Our matching desk has identified a verified funding opportunity aligned with *${resolvedClient}*'s profile.`,
        introEmail: `Our matching desk has identified a verified funding opportunity aligned with ${resolvedClient}'s profile.`,
        summaryTitle: 'Opportunity Overview',
        summaryRows: [
          { label: 'Grant Programme', value: grantTitle || 'Eligible Grant Facility' },
          { label: 'Funding Partner', value: funderName || '' },
          { label: 'Funding Range', value: fundingRange || '' },
          { label: 'Application Deadline', value: closingDate || 'Rolling Window' },
          { label: 'Eligibility Match', value: matchScore ? `${matchScore}/100` : '' }
        ],
        portalUrl,
        nextStepWa: 'Kindly reply *"PROCEED"* to this message if you would like our advisory team to begin structuring your proposal and compliance dossier immediately.',
        nextStepEmail: 'Kindly reply "PROCEED" to this message if you would like our advisory team to begin structuring your proposal and compliance dossier immediately.'
      });
      break;

    case 'missing_documents': {
      const countText = missingCount ? `${missingCount} mandatory document(s)` : 'mandatory compliance documents';
      subject = `Action Required: ${countText} Pending for ${resolvedClient}`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Compliance & Documentation Desk',
        contactName: resolvedContact,
        introWa: `To keep your grant application moving smoothly for *${resolvedClient}*, we kindly need *${countText}* uploaded to your compliance dossier.`,
        introEmail: `To keep your grant application moving smoothly for ${resolvedClient}, we kindly need ${countText} uploaded to your compliance dossier.`,
        summaryTitle: 'Dossier Status',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Pending Items', value: countText },
          { label: 'Status', value: 'Awaiting Client Upload' }
        ],
        portalUrl,
        portalHeading: 'Secure Upload Portal',
        nextStepWa: 'Please upload clear PDF or photo copies via your secure portal link above. Reply here if you need assistance obtaining any document.',
        nextStepEmail: 'Please upload clear PDF or photo copies via your secure portal link above. Reply to this email if you need assistance obtaining any document.'
      });
      break;
    }

    case 'expiring_upload_link': {
      const expiryFormatted = expiresAt
        ? new Date(expiresAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
        : 'within 24 hours';
      subject = `Reminder: Secure Document Portal Link Expiring Soon (${resolvedClient})`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Compliance & Documentation Desk',
        contactName: resolvedContact,
        introWa: `For your security, your private KIA document upload link for *${resolvedClient}* is scheduled to expire soon.`,
        introEmail: `For your security, your private KIA document upload link for ${resolvedClient} is scheduled to expire soon.`,
        summaryTitle: 'Portal Access Notice',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Link Expires', value: expiryFormatted }
        ],
        portalUrl,
        portalHeading: 'Complete Your Upload Now',
        nextStepWa: 'Please upload any remaining files before expiry, or reply *"RENEW"* if you would like your officer to issue a fresh 72-hour secure link.',
        nextStepEmail: 'Please upload any remaining files before expiry, or reply "RENEW" if you would like your officer to issue a fresh 72-hour secure link.'
      });
      break;
    }

    case 'document_verified':
      subject = `Document Verified: ${documentName} (${resolvedClient})`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Compliance & Verification Desk',
        contactName: resolvedContact,
        introWa: `We are pleased to confirm that your submitted document for *${resolvedClient}* has been reviewed and officially verified.`,
        introEmail: `We are pleased to confirm that your submitted document for ${resolvedClient} has been reviewed and officially verified.`,
        summaryTitle: 'Verification Summary',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Document', value: documentName || 'Compliance Document' },
          { label: 'Status', value: 'Verified & Compliant' }
        ],
        portalUrl,
        nextStepWa: 'No further action is required for this document. Our advisory team is continuing with the remaining items in your grant dossier.',
        nextStepEmail: 'No further action is required for this document. Our advisory team is continuing with the remaining items in your grant dossier.'
      });
      break;

    case 'document_rejected':
      subject = `Action Needed: Replacement Requested for ${documentName} (${resolvedClient})`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Compliance & Verification Desk',
        contactName: resolvedContact,
        introWa: `Our compliance desk reviewed your upload for *${resolvedClient}* and requires a quick replacement so we can clear your dossier without delay.`,
        introEmail: `Our compliance desk reviewed your upload for ${resolvedClient} and requires a quick replacement so we can clear your dossier without delay.`,
        summaryTitle: 'Document Review Details',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Document', value: documentName || 'Submitted File' },
          { label: 'Status', value: 'Re-upload Requested' }
        ],
        calloutTitle: 'Specific Adjustment Needed',
        calloutBodyWa: `_${rejectionReason || 'Please upload a clearer, complete, and fully signed copy.'}_`,
        calloutBodyEmail: rejectionReason || 'Please upload a clearer, complete, and fully signed copy.',
        portalUrl,
        portalHeading: 'Re-upload via Secure Portal',
        nextStepWa: 'Please upload the updated file using the secure portal link above. Reply here if you need clarification.',
        nextStepEmail: 'Please upload the updated file using the secure portal link above. Reply to this email if you need clarification.'
      });
      break;

    case 'qa_passed':
      subject = `Senior QA Approved: ${grantTitle || 'Your Grant Proposal'} (${resolvedClient})`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Senior Quality Assurance Gate',
        contactName: resolvedContact,
        introWa: `Excellent progress on your grant file for *${resolvedClient}*. Your complete proposal package has cleared KIA's Senior Quality Assurance review.`,
        introEmail: `Excellent progress on your grant file for ${resolvedClient}. Your complete proposal package has cleared KIA's Senior Quality Assurance review.`,
        summaryTitle: 'Quality Assurance Clearance',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Target Grant', value: grantTitle || 'Matched Opportunity' },
          { label: 'Stage', value: 'Approved for Funder Submission' }
        ],
        portalUrl,
        nextStepWa: 'Our team is now proceeding to lodge your application on the official funder portal. You will receive your official submission reference number immediately upon filing.',
        nextStepEmail: 'Our team is now proceeding to lodge your application on the official funder portal. You will receive your official submission reference number immediately upon filing.'
      });
      break;

    case 'application_submitted':
      subject = `Officially Submitted! Reference ${referenceNumber || ''} — ${grantTitle || resolvedClient}`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Grant Submission Desk',
        contactName: resolvedContact,
        introWa: `We are pleased to confirm that your grant application for *${resolvedClient}* has been officially submitted to the funding organization.`,
        introEmail: `We are pleased to confirm that your grant application for ${resolvedClient} has been officially submitted to the funding organization.`,
        summaryTitle: 'Submission Confirmation',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Opportunity', value: grantTitle || 'Grant Facility' },
          { label: 'Status', value: 'Officially Submitted' },
          { label: 'Funder Reference', value: referenceNumber || 'Sealed in Dossier', mono: true }
        ],
        portalUrl,
        nextStepWa: 'Our advisory desk is actively tracking the evaluation timeline and will notify you immediately of any shortlisting notice, due diligence request, or award update.',
        nextStepEmail: 'Our advisory desk is actively tracking the evaluation timeline and will notify you immediately of any shortlisting notice, due diligence request, or award update.'
      });
      break;

    case 'payment_verified':
      subject = `Official Payment Confirmed (${invoiceNumber || 'Receipt'}) — KIA-Start Up Consult`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Finance & Advisory Desk',
        contactName: resolvedContact,
        introWa: `Thank you. Our Finance Desk has officially verified and reconciled your payment for *${resolvedClient}*.`,
        introEmail: `Thank you. Our Finance Desk has officially verified and reconciled your payment for ${resolvedClient}.`,
        summaryTitle: 'Payment Receipt Summary',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Invoice Ref', value: invoiceNumber || '', mono: true },
          { label: 'Amount Verified', value: amountLabel || 'Confirmed' },
          { label: 'Ledger Status', value: 'Cleared & Verified' }
        ],
        portalUrl,
        nextStepWa: 'Your grant advisory workflow is actively progressing. Your assigned grant officer will coordinate the next milestone with you shortly.',
        nextStepEmail: 'Your grant advisory workflow is actively progressing. Your assigned grant officer will coordinate the next milestone with you shortly.'
      });
      break;

    case 'invoice_issued': {
      const paymentLinesWa = [];
      const paymentLinesEmail = [];
      if (paymentDetails?.momoNumber) {
        paymentLinesWa.push(
          `• *MTN Mobile Money:* \`${paymentDetails.momoNumber}\`${paymentDetails.momoAccountName ? ` (${paymentDetails.momoAccountName})` : ''}`
        );
        paymentLinesEmail.push(
          `- MTN Mobile Money: ${paymentDetails.momoNumber}${paymentDetails.momoAccountName ? ` (${paymentDetails.momoAccountName})` : ''}`
        );
      }
      if (paymentDetails?.bankName && paymentDetails?.bankAccountNumber) {
        paymentLinesWa.push(
          `• *Bank Transfer:* ${paymentDetails.bankName} — A/C \`${paymentDetails.bankAccountNumber}\`${paymentDetails.bankAccountName ? ` (${paymentDetails.bankAccountName})` : ''}`
        );
        paymentLinesEmail.push(
          `- Bank Transfer: ${paymentDetails.bankName} — A/C ${paymentDetails.bankAccountNumber}${paymentDetails.bankAccountName ? ` (${paymentDetails.bankAccountName})` : ''}`
        );
      }

      subject = `Official Invoice ${invoiceNumber || ''} — KIA-Start Up Consult (${resolvedClient})`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Finance & Billing Desk',
        contactName: resolvedContact,
        introWa: `Please find your official billing summary from *KIA-Start Up Consult* for *${resolvedClient}*.`,
        introEmail: `Please find your official billing summary from KIA-Start Up Consult for ${resolvedClient}.`,
        summaryTitle: 'Invoice Details',
        summaryRows: [
          { label: 'Organization', value: resolvedClient },
          { label: 'Invoice Number', value: invoiceNumber || '', mono: true },
          { label: 'Amount Due', value: amountLabel || '' },
          { label: 'Due Date', value: dueDate || '' }
        ],
        calloutTitle: paymentLinesWa.length > 0 ? 'Official Payment Channels' : undefined,
        calloutBodyWa: paymentLinesWa.length > 0 ? paymentLinesWa.join('\n') : undefined,
        calloutBodyEmail: paymentLinesEmail.length > 0 ? paymentLinesEmail.join('\n') : undefined,
        portalUrl,
        nextStepWa: 'Once settled, kindly reply with your transaction reference or payment screenshot so our Finance Desk can verify and issue your official receipt immediately.',
        nextStepEmail: 'Once settled, kindly reply with your transaction reference or payment screenshot so our Finance Desk can verify and issue your official receipt immediately.'
      });
      break;
    }

    case 'grant_awarded':
      subject = `Congratulations! Grant Awarded — ${grantTitle || resolvedClient}`;
      formatted = buildExecutiveMessages({
        deskLabel: 'Executive Advisory Desk',
        contactName: resolvedContact,
        introWa: `Warmest congratulations! We are delighted to record that *${resolvedClient}* has been officially awarded funding.`,
        introEmail: `Warmest congratulations! We are delighted to record that ${resolvedClient} has been officially awarded funding.`,
        summaryTitle: 'Award Record',
        summaryRows: [
          { label: 'Recipient', value: resolvedClient },
          { label: 'Grant Programme', value: grantTitle || 'Awarded Facility' },
          { label: 'Outcome', value: 'Officially Awarded' }
        ],
        portalUrl,
        nextStepWa: 'Our senior team is standing by to assist with grant agreement review, disbursement conditions, and post-award compliance reporting.',
        nextStepEmail: 'Our senior team is standing by to assist with grant agreement review, disbursement conditions, and post-award compliance reporting.'
      });
      break;

    default:
      formatted = buildExecutiveMessages({
        deskLabel: 'Grant Advisory Desk',
        contactName: resolvedContact,
        introWa: `We have a new progress update on your grant advisory file for *${resolvedClient}*.`,
        introEmail: `We have a new progress update on your grant advisory file for ${resolvedClient}.`,
        portalUrl
      });
  }

  const waDigits = normalizeGhanaWhatsAppPhone(resolvedPhone);
  const whatsappHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(formatted.whatsappMessage)}`
    : null;
  const mailtoHref = resolvedEmail
    ? `mailto:${resolvedEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formatted.emailBody)}`
    : null;

  return {
    clientName: resolvedClient,
    contactName: resolvedContact,
    email: resolvedEmail,
    phone: resolvedPhone,
    portalUrl,
    subject,
    message: formatted.whatsappMessage,
    whatsappMessage: formatted.whatsappMessage,
    emailBody: formatted.emailBody,
    whatsappHref,
    mailtoHref
  };
}

/**
 * Formats the 07:30 GMT internal Morning Operations Brief cleanly for
 * KIA's leadership/staff WhatsApp group.
 */
export function formatTeamMorningBriefWhatsApp(digest) {
  if (!digest) return '';
  const s = digest.summary || {};
  const lines = [
    '*KIA-START UP CONSULT*',
    `_Morning Operations Brief · ${digest.dateLabel || ''}_`,
    WA_DIVIDER,
    '',
    '*Daily Control Snapshot*',
    `• *Grant Deadlines (≤14d):* ${s.urgentDeadlinesCount ?? 0}`,
    `• *Stalled Cases (≥7d quiet):* ${s.stalledCasesCount ?? 0}`,
    `• *Documents Awaiting QA:* ${s.pendingReviewDocsCount ?? 0}`,
    `• *Overdue Staff Tasks:* ${s.overdueTasksCount ?? 0}`,
    `• *Pending Fee Verifications:* ${s.pendingPaymentsCount ?? 0}`,
    `• *Grant Links to Check:* ${s.staleGrantsCount ?? 0}`
  ];

  if (Array.isArray(digest.urgentDeadlines) && digest.urgentDeadlines.length > 0) {
    lines.push('', '*Deadline Watch*');
    for (const d of digest.urgentDeadlines) {
      const urgency = d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d left`;
      lines.push(`• *${d.clientName}* — ${d.grantTitle} (\`${urgency}\`, due ${d.deadline})`);
    }
  } else {
    lines.push('', '*Deadline Watch*', '_All active grant deadlines are safely outside 14 days._');
  }

  if (Array.isArray(digest.stalledCases) && digest.stalledCases.length > 0) {
    lines.push('', '*Stalled Client Files*');
    for (const c of digest.stalledCases) {
      lines.push(`• \`${c.caseNumber}\` *${c.clientName}* — ${c.daysQuiet} days quiet (_${c.severity}_)`);
    }
  } else {
    lines.push('', '*Stalled Client Files*', '_Zero stalled cases today._');
  }

  lines.push(
    '',
    '*Open Workspace*',
    'https://grantapp.kiastartupconsult.com/'
  );

  return lines.join('\n');
}
