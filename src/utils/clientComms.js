/**
 * Branded Milestone Client Communications Helper
 *
 * Generates ready-to-send WhatsApp and Email client updates for every major
 * advisory milestone so clients receive proactive, clear status updates
 * (the "DHL tracking" white-glove experience).
 */

import { crmService } from '../services/crmService';
import { documentService } from '../services/documentService';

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
  referenceNumber,
  invoiceNumber,
  amountLabel,
  paymentDetails
}) {
  const caseObj = caseId ? crmService.getCases().find((c) => c.id === caseId) : null;
  const contact = caseObj?.primaryContact || {};
  const resolvedClient = clientName || caseObj?.tradingName || caseObj?.legalName || 'Valued Client';
  const resolvedContact = contactName || contact.fullName || `${resolvedClient} Team`;
  const resolvedEmail = email || contact.email || '';
  const resolvedPhone = phone || contact.whatsapp || contact.phone || '';
  const portalUrl = getClientPortalLinkForCase(caseId);
  const portalLine = portalUrl ? `\n\nTrack your live grant progress & documents here:\n${portalUrl}` : '';

  let subject = `Update on Your Grant Advisory File — ${resolvedClient}`;
  let message = '';

  switch (milestone) {
    case 'document_verified':
      subject = `Document Verified: ${documentName} (${resolvedClient})`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Great news from KIA-Start Up Consult! Your "${documentName}" for ${resolvedClient} has been reviewed and officially verified in your grant dossier.${portalLine}\n\n` +
        `— KIA-START UP CONSULT Grant Advisory Desk`;
      break;

    case 'document_rejected':
      subject = `Quick Action Needed: Re-upload ${documentName} (${resolvedClient})`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Our compliance team reviewed "${documentName}" for ${resolvedClient} and needs a quick replacement before we can clear your dossier:\n\n` +
        `Reason: ${rejectionReason || 'Please upload a clearer, complete copy.'}${portalLine}\n\n` +
        `Reply here if you need any assistance.\n— KIA-START UP CONSULT`;
      break;

    case 'qa_passed':
      subject = `Internal QA Cleared: ${grantTitle || 'Your Grant Proposal'} (${resolvedClient})`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Your grant proposal for "${grantTitle || 'your target opportunity'}" (${resolvedClient}) has passed KIA's Senior Quality Assurance review and is now cleared for official funder submission.${portalLine}\n\n` +
        `We will send your official submission reference number immediately after lodging.\n— KIA-START UP CONSULT`;
      break;

    case 'application_submitted':
      subject = `Submitted! Official Reference ${referenceNumber || ''} — ${grantTitle || resolvedClient}`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Congratulations! Your grant application for "${grantTitle || 'your target grant'}" (${resolvedClient}) has been officially submitted to the funder.\n\n` +
        `Official Submission Reference: ${referenceNumber || 'Recorded in Dossier'}${portalLine}\n\n` +
        `We will monitor the review timeline closely and keep you posted on every update.\n— KIA-START UP CONSULT`;
      break;

    case 'payment_verified':
      subject = `Official Payment Confirmed (${invoiceNumber || ''}) — KIA-Start Up Consult`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Thank you! We have verified your payment of ${amountLabel || 'your fee'} for ${resolvedClient}` +
        `${invoiceNumber ? ` (Invoice ${invoiceNumber})` : ''}. Your grant advisory workflow is actively progressing.${portalLine}\n\n` +
        `— KIA-START UP CONSULT Finance & Advisory Desk`;
      break;

    case 'invoice_issued': {
      const momoLine = paymentDetails?.momoNumber
        ? `\nMTN Mobile Money: ${paymentDetails.momoNumber}${paymentDetails.momoAccountName ? ` (${paymentDetails.momoAccountName})` : ''}`
        : '';
      const bankLine = paymentDetails?.bankName && paymentDetails?.bankAccountNumber
        ? `\nBank Transfer: ${paymentDetails.bankName} — A/C ${paymentDetails.bankAccountNumber} (${paymentDetails.bankAccountName || 'KIA-START UP CONSULT'})`
        : '';
      subject = `Invoice ${invoiceNumber || ''} — KIA-Start Up Consult (${resolvedClient})`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Please find your official KIA-Start Up Consult invoice (${invoiceNumber || ''}) for ${resolvedClient} in the amount of ${amountLabel || ''}.` +
        `${momoLine}${bankLine}${portalLine}\n\n` +
        `Once paid, kindly reply with your transaction reference so our Finance Desk can issue your verified receipt immediately.\n— KIA-START UP CONSULT`;
      break;
    }

    case 'grant_awarded':
      subject = `Congratulations! Grant Awarded — ${grantTitle || resolvedClient}`;
      message =
        `Hello ${resolvedContact},\n\n` +
        `Wonderful news! Your application for "${grantTitle || 'your grant'}" (${resolvedClient}) has been officially recorded as AWARDED! ` +
        `Our team is standing by to support disbursement compliance and milestone reporting.${portalLine}\n\n` +
        `— KIA-START UP CONSULT`;
      break;

    default:
      message =
        `Hello ${resolvedContact},\n\n` +
        `We have a new progress update on your grant advisory file for ${resolvedClient}.${portalLine}\n\n` +
        `— KIA-START UP CONSULT`;
  }

  const waDigits = normalizeGhanaWhatsAppPhone(resolvedPhone);
  const whatsappHref = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}` : null;
  const mailtoHref = resolvedEmail
    ? `mailto:${resolvedEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
    : null;

  return {
    clientName: resolvedClient,
    contactName: resolvedContact,
    email: resolvedEmail,
    phone: resolvedPhone,
    portalUrl,
    subject,
    message,
    whatsappHref,
    mailtoHref
  };
}
