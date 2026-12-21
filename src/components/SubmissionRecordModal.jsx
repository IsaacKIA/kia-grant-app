import React, { useState } from 'react';
import { X, Send, FileCheck, CheckCircle2, MessageSquare, Mail, Copy } from 'lucide-react';
import { applicationService } from '../services/applicationService';
import { authService } from '../services/authService';
import { buildMilestoneClientUpdate } from '../utils/clientComms';
import { toast } from './ToastProvider';

export default function SubmissionRecordModal({ application, onClose, onSubmitted }) {
  const [referenceNumber, setReferenceNumber] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sealedComms, setSealedComms] = useState(null);

  if (!application) return null;

  const currentUser = authService.getCurrentUser();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!referenceNumber.trim()) {
      toast.warning('Official funder submission reference ID is strictly mandatory.');
      return;
    }

    setIsSubmitting(true);
    try {
      await applicationService.recordSubmissionEvidence(application.id, {
        submissionReferenceNumber: referenceNumber.trim(),
        submissionEvidenceUrl: evidenceNote.trim() || 'Submission receipt logged in private storage',
        notes: `Submitted by ${currentUser.fullName} on ${new Date().toLocaleDateString('en-GB')}`
      });
      setIsSubmitting(false);
      toast.success('Official submission reference sealed.');
      onSubmitted();
      setSealedComms(
        buildMilestoneClientUpdate({
          milestone: 'application_submitted',
          caseId: application.caseId,
          clientName: application.clientName,
          grantTitle: application.grantTitle,
          referenceNumber: referenceNumber.trim()
        })
      );
    } catch (err) {
      setIsSubmitting(false);
      toast.error(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-fadeIn">
        {/* Header */}
        <div className="bg-white text-slate-900 px-6 py-4 flex items-center justify-between border-b border-slate-200">
          <div>
            <div className="flex items-center space-x-1.5 text-emerald-700 font-semibold uppercase text-[10px] tracking-wider">
              <FileCheck className="w-3.5 h-3.5" />
              <span>Submission Evidence Desk</span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
              Record External Submission: {application.applicationNumber}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">{application.clientName} &middot; {application.grantTitle}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        {sealedComms ? (
          <div className="p-6 space-y-4 text-xs">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Submission Reference Permanently Sealed</span>
              </div>
              <p className="text-[11px] text-emerald-900">
                Reference <strong className="font-mono">{referenceNumber.trim()}</strong> is locked in the audit log. Send instant confirmation to <strong>{sealedComms.clientName}</strong>:
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sealedComms.whatsappHref && (
                <a
                  href={sealedComms.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp Submission Proof</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(sealedComms.whatsappMessage);
                  toast.success('Formatted WhatsApp message copied.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy WhatsApp</span>
              </button>
              {sealedComms.mailtoHref && (
                <a
                  href={sealedComms.mailtoHref}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email Confirmation</span>
                </a>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-900 text-[11px] space-y-1">
            <strong className="font-semibold block">Official Reference Required:</strong>
            <p>
              Applications must NEVER be marked "Submitted" without physical confirmation evidence from the donor portal or official receipt email.
            </p>
          </div>

          <div>
            <label className="font-bold text-slate-700 uppercase block mb-1">
              Funder Portal Submission Reference ID *
            </label>
            <input
              type="text"
              placeholder="e.g. GEA-YS-2026-99214 or TEF-APP-781923"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2.5 font-mono text-xs font-bold"
              required
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 uppercase block mb-1">
              Confirmation Screenshot Reference / Receipt Details *
            </label>
            <textarea
              rows="3"
              value={evidenceNote}
              onChange={(e) => setEvidenceNote(e.target.value)}
              placeholder="e.g. Received official confirmation email from tefconnect.net at 14:32 GMT; confirmation screenshot saved in case dossier."
              className="w-full border border-slate-300 rounded-lg p-2.5"
              required
            />
          </div>

          <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-[11px] text-slate-500">
            Submitting Officer: <strong className="text-slate-800">{currentUser.fullName} ({currentUser.roleLabel})</strong>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg font-bold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-lg shadow-sm transition flex items-center space-x-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Verifying...' : 'Confirm Submission to Funder'}</span>
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}

