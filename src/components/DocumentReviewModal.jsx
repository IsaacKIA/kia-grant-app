import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, FileText, Download, ExternalLink, Loader2, MessageSquare, Mail, Copy } from 'lucide-react';
import { documentService } from '../services/documentService';
import { authService } from '../services/authService';
import { buildMilestoneClientUpdate } from '../utils/clientComms';
import { toast } from './ToastProvider';

export default function DocumentReviewModal({ requirement, onClose, onReviewed }) {
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(() => Boolean(requirement?.uploadedFile?.storagePath));
  const [completedUpdate, setCompletedUpdate] = useState(null);

  const file = requirement?.uploadedFile || null;

  useEffect(() => {
    let cancelled = false;
    if (!file?.storagePath) {
      return () => { cancelled = true; };
    }
    documentService
      .getSignedDownloadUrl(file.storagePath)
      .then(url => {
        if (!cancelled) setPreviewUrl(url || null);
      })
      .catch(() => {
        if (!cancelled) setPreviewUrl(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => { cancelled = true; };
  }, [file?.storagePath]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!requirement || !file) return null;

  const currentUser = authService.getCurrentUser();
  const isImage = /\.(png|jpe?g)$/i.test(file.fileName || '') || (file.mimeType || '').startsWith('image/');
  const isPdf = /\.pdf$/i.test(file.fileName || '') || file.mimeType === 'application/pdf';

  const handleVerify = async () => {
    setIsSubmitting(true);
    try {
      await documentService.verifyDocument(requirement.id, `Verified by ${currentUser.fullName}`);
      setIsSubmitting(false);
      toast.success(`"${requirement.documentName}" marked as verified.`);
      onReviewed();
      setCompletedUpdate({
        type: 'verified',
        comms: buildMilestoneClientUpdate({
          milestone: 'document_verified',
          caseId: requirement.caseId,
          clientName: requirement.clientName,
          documentName: requirement.documentName
        })
      });
    } catch (err) {
      setIsSubmitting(false);
      toast.error(err.message);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      toast.warning('Please state a specific correction reason for the client.');
      return;
    }
    setIsSubmitting(true);
    try {
      await documentService.rejectDocument(requirement.id, rejectionReason);
      setIsSubmitting(false);
      toast.info(`Correction requested for "${requirement.documentName}".`);
      onReviewed();
      setCompletedUpdate({
        type: 'rejected',
        comms: buildMilestoneClientUpdate({
          milestone: 'document_rejected',
          caseId: requirement.caseId,
          clientName: requirement.clientName,
          documentName: requirement.documentName,
          rejectionReason: rejectionReason.trim()
        })
      });
    } catch (err) {
      setIsSubmitting(false);
      toast.error(err.message);
    }
  };

  const handleOpenExternal = async () => {
    try {
      if (previewUrl) {
        window.open(previewUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      if (file.storagePath) {
        const signedUrl = await documentService.getSignedDownloadUrl(file.storagePath);
        if (signedUrl) {
          window.open(signedUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      }
      toast.warning('This file was recorded in local offline mode and does not have a cloud file attached.');
    } catch (err) {
      toast.error(`Could not open file: ${err.message}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fadeIn bg-white rounded-2xl max-w-5xl w-full h-[85vh] shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="bg-white px-6 py-4 flex items-center justify-between border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-slate-900 truncate">Document Verification Desk</h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {requirement.clientName} &middot; {requirement.documentName}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenExternal}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Original</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              aria-label="Close document reviewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Split-Screen Body: Preview (Left) + Review Controls (Right) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Document Preview Canvas */}
          <div className="lg:col-span-7 bg-slate-100/80 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col items-center justify-center p-4 overflow-auto">
            {loadingPreview ? (
              <div className="text-center space-y-2 text-slate-500 text-xs">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-slate-400" />
                <p>Loading secure preview...</p>
              </div>
            ) : previewUrl && isImage ? (
              <img
                src={previewUrl}
                alt={file.fileName}
                className="max-h-full max-w-full object-contain rounded-lg shadow-sm border border-slate-200 bg-white"
              />
            ) : previewUrl && isPdf ? (
              <iframe
                src={previewUrl}
                title={file.fileName}
                className="w-full h-full min-h-[340px] rounded-lg border border-slate-200 bg-white"
              />
            ) : (
              <div className="text-center max-w-xs space-y-3 bg-white p-6 rounded-xl border border-slate-200 shadow-2xs">
                <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900 break-all">{file.fileName}</p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {file.storagePath
                      ? 'Inline preview is unavailable for this file format. Open the original file to inspect.'
                      : 'Recorded in local offline mode without an attached cloud file.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenExternal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download / Open File</span>
                </button>
              </div>
            )}
          </div>

          {/* Right: Metadata, Checklist & Decision Controls */}
          <div className="lg:col-span-5 p-6 overflow-y-auto flex flex-col justify-between space-y-5 text-xs">
            <div className="space-y-4">
              {/* File Metadata */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
                <p className="font-semibold text-slate-900 break-all">{file.fileName}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {file.fileSize} &middot; Uploaded {new Date(file.uploadedAt).toLocaleString('en-GB')}
                </p>
                {file.clientNote && (
                  <p className="mt-2 text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 italic text-[11px]">
                    &ldquo;{file.clientNote}&rdquo;
                  </p>
                )}
              </div>

              {/* Verification Checklist */}
              <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 space-y-2 text-[11px] text-slate-600">
                <p className="font-semibold text-slate-900 text-xs">Verification Checklist</p>
                <p>1. Confirm legal name matches the client&apos;s ORC registration.</p>
                <p>2. Verify official stamp, renewal validity, or bank transaction dates.</p>
                <p>3. Reject if pages are cropped, blurry, or missing signatures.</p>
              </div>
            </div>

            {/* Decision Form or Post-Decision Client Notification */}
            {completedUpdate ? (
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <div className={`p-3.5 rounded-xl border ${
                  completedUpdate.type === 'verified'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}>
                  <p className="font-semibold text-xs">
                    {completedUpdate.type === 'verified'
                      ? 'Document Verified — Notify Client?'
                      : 'Correction Logged — Send Re-upload Link to Client?'}
                  </p>
                  <p className="text-[11px] opacity-85 mt-0.5">
                    Proactively updating {completedUpdate.comms.clientName} eliminates follow-up delays.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {completedUpdate.comms.whatsappHref && (
                    <a
                      href={completedUpdate.comms.whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Send WhatsApp Update</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(completedUpdate.comms.whatsappMessage);
                      toast.success('Formatted WhatsApp message copied.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy WhatsApp</span>
                  </button>
                  {completedUpdate.comms.mailtoHref && (
                    <a
                      href={completedUpdate.comms.mailtoHref}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Send Email</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="ml-auto px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : isRejecting ? (
              <form onSubmit={handleReject} className="space-y-3 pt-4 border-t border-slate-200">
                <label htmlFor="doc-reject-reason" className="font-semibold text-rose-800 block text-xs">
                  Correction Required *
                </label>
                <textarea
                  id="doc-reject-reason"
                  rows="3"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Page 2 of ORC Form 3 is missing signature; please upload the complete signed copy..."
                  className="w-full border border-rose-300 rounded-lg p-2.5 text-xs bg-rose-50/30 focus:outline-none focus:ring-2 focus:ring-rose-200"
                  required
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRejecting(false)}
                    className="px-3 py-2 border border-slate-200 rounded-lg font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-2 bg-rose-600 text-white font-medium rounded-lg hover:bg-rose-700 disabled:opacity-60"
                  >
                    {isSubmitting ? 'Sending...' : 'Request Correction'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsRejecting(true)}
                  className="px-3.5 py-2 border border-rose-200 text-rose-700 hover:bg-rose-50 font-medium rounded-lg transition"
                >
                  Request Correction
                </button>

                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition inline-flex items-center justify-center gap-1.5 shadow-xs disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmitting ? 'Verifying...' : 'Verify Compliant'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
