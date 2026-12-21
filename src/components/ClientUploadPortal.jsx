import React, { useState, useEffect } from 'react';
import { 
  UploadCloud, FileText, CheckCircle2, AlertTriangle, ShieldCheck, 
  Clock, Lock, Check, ArrowLeft, Target 
} from 'lucide-react';
import { documentService } from '../services/documentService';
import { toast } from './ToastProvider';

const STAGE_LABELS = {
  opportunity_selected: 'Opportunity Selected',
  eligibility_review: 'Eligibility Check',
  information_collection: 'Collecting Information',
  proposal_preparation: 'Writing Proposal',
  budget_preparation: 'Preparing Budget',
  internal_review: 'Internal Quality Review',
  client_confirmation: 'Client Confirmation',
  approved_for_submission: 'Ready to Submit',
  submitted: 'Submitted to Funder',
  under_funder_review: 'Under Funder Review',
  decision_received: 'Decision Received',
  awarded: 'Grant Awarded',
  rejected: 'Not Funded'
};

export default function ClientUploadPortal({ token, onExitPortal }) {
  const [tokenStatus, setTokenStatus] = useState(() =>
    token
      ? { valid: false, checking: true }
      : { valid: false, checking: false, error: 'No upload token provided in URL.' }
  );
  const [requirements, setRequirements] = useState([]);
  const [caseSummary, setCaseSummary] = useState(null);
  const [applications, setApplications] = useState([]);
  const [readinessAssessment, setReadinessAssessment] = useState(null);
  const [activeReqId, setActiveReqId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [clientNote, setClientNote] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      const val = await documentService.validateUploadTokenAsync(token);
      if (cancelled) return;
      if (val.valid) {
        setTokenStatus({ valid: true, checking: false, tokenRecord: val.tokenRecord });
        const reqs = val.requirements || [];
        setRequirements(reqs);
        setCaseSummary(val.caseSummary || null);
        setApplications(val.applications || []);
        setReadinessAssessment(val.readinessAssessment || null);
        if (reqs.length > 0) setActiveReqId(reqs[0].id);
      } else {
        setTokenStatus({ valid: false, checking: false, error: val.error });
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const maxBytes = 15 * 1024 * 1024; // 15 MB
      const allowedExt = /\.(pdf|doc|docx|png|jpg|jpeg)$/i;
      const allowedMimeTypes = new Set([
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/png',
        'image/jpeg'
      ]);
      if (!allowedExt.test(file.name) || (file.type && !allowedMimeTypes.has(file.type))) {
        toast.warning('Unsupported file type. Please upload a PDF, Word (.doc/.docx), PNG, or JPG file.');
        e.target.value = '';
        return;
      }
      if (file.size > maxBytes) {
        toast.warning('File is too large. Maximum allowed size is 15 MB.');
        e.target.value = '';
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile || !activeReqId) return;

    setIsSubmitting(true);
    try {
      await documentService.uploadClientFile(activeReqId, {
        file: selectedFile,
        fileName: selectedFile.name,
        fileSize: `${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB`,
        mimeType: selectedFile.type || 'application/octet-stream',
        clientNote: clientNote.trim()
      }, token);

      // Refresh list
      const refreshedVal = await documentService.validateUploadTokenAsync(token);
      setRequirements(refreshedVal.valid ? (refreshedVal.requirements || []) : []);
      setSelectedFile(null);
      setClientNote('');
      setIsSubmitting(false);
      setUploadSuccess(true);
      toast.success('Document uploaded securely for officer verification.');
      setTimeout(() => setUploadSuccess(false), 4000);
    } catch (err) {
      setIsSubmitting(false);
      toast.error(err.message);
    }
  };

  if (tokenStatus.checking) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 text-white">
        <div className="text-center space-y-3">
          <Clock className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
          <p className="text-sm font-semibold">Validating secure upload token...</p>
        </div>
      </div>
    );
  }

  if (!tokenStatus.valid) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl max-w-md w-full p-8 shadow-2xl border border-slate-200 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black text-slate-900">Link Invalid or Expired</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {tokenStatus.error || 'The secure document upload link is invalid or has expired.'}
          </p>
          <div className="bg-slate-50 p-4 rounded-xl text-[11px] text-slate-500 border border-slate-200">
            For assistance, contact your assigned KIA Grant Consultant or email <span className="text-slate-800 font-bold">advisory@kia-startup.com</span>.
          </div>
          {onExitPortal && (
            <button
              onClick={onExitPortal}
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 pt-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Staff Portal</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const activeReq = requirements.find(r => r.id === activeReqId);
  const verifiedDocsCount = requirements.filter(r => r.status === 'verified').length;
  const docProgressPct = requirements.length > 0 ? Math.round((verifiedDocsCount / requirements.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col font-sans">
      {/* Editorial Top Header */}
      <header className="bg-white border-b border-slate-200/90 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-amber-400 font-bold flex items-center justify-center text-xs">
              KIA
            </div>
            <div>
              <span className="font-semibold text-sm tracking-tight text-slate-900 block leading-tight">
                KIA-Start Up Consult
              </span>
              <span className="text-[11px] text-slate-500">Client Readiness &amp; Document Portal</span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center space-x-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2.5 py-1 rounded-md font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Encrypted Link</span>
            </span>
            {onExitPortal && (
              <button
                type="button"
                onClick={onExitPortal}
                className="text-xs bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg font-medium transition"
              >
                Exit Portal
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 space-y-5">
        {/* Welcome + Document Completion Summary */}
        <div className="bg-white rounded-xl p-6 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Client Workspace</p>
              <h1 className="text-xl font-semibold text-slate-900 tracking-tight mt-0.5">
                {tokenStatus.tokenRecord?.clientName}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Upload required documents, track verification status, and view your grant readiness &amp; active applications.
              </p>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <span className="text-[11px] text-slate-500 block">Dossier Verified</span>
              <strong className="tabular-nums text-lg font-semibold text-slate-900">
                {verifiedDocsCount} / {requirements.length} ({docProgressPct}%)
              </strong>
            </div>
          </div>

          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${docProgressPct}%` }}
            />
          </div>
        </div>

        {/* Client Readiness Score Card (Portal 2.0) */}
        {readinessAssessment && (
          <div className="bg-white rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Grant Readiness Score</h2>
                <p className="text-[11px] text-slate-500">
                  Assessed on {new Date(readinessAssessment.assessedAt).toLocaleDateString('en-GB')}
                </p>
              </div>
              <div className="text-right">
                <span className="tabular-nums text-2xl font-semibold text-slate-900">
                  {readinessAssessment.totalScore}
                  <span className="text-xs text-slate-400 font-normal"> / 100</span>
                </span>
                {readinessAssessment.tier?.label && (
                  <span className="block text-[11px] font-medium text-emerald-700">
                    {readinessAssessment.tier.label}
                  </span>
                )}
              </div>
            </div>
            {Array.isArray(readinessAssessment.gaps) && readinessAssessment.gaps.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <p className="text-[11px] font-medium text-slate-600">Top Recommended Actions to Unlock More Grants:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {readinessAssessment.gaps.slice(0, 4).map((gap, i) => (
                    <div key={i} className="text-[11px] bg-slate-50 border border-slate-200/80 rounded-lg p-2.5">
                      <strong className="text-slate-800 block">{gap.criterionTitle}</strong>
                      <span className="text-slate-500">{gap.fixAction}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Case & Grant Application Progress */}
        {(caseSummary || applications.length > 0) && (
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Target className="w-4 h-4 text-amber-600" />
                <h2 className="text-sm font-bold text-slate-900">Your Case &amp; Grant Progress</h2>
              </div>
              {caseSummary?.caseNumber && (
                <span className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded border border-slate-200">
                  {caseSummary.caseNumber}
                </span>
              )}
            </div>

            {caseSummary?.nextActionDescription && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950">
                <strong className="font-bold">Current Next Step: </strong>
                <span>{caseSummary.nextActionDescription}</span>
                {caseSummary.nextActionDueDate && (
                  <span className="ml-2 text-amber-700 font-semibold">(Target: {caseSummary.nextActionDueDate})</span>
                )}
              </div>
            )}

            {applications.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {applications.map(app => (
                  <div key={app.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-slate-500">{app.applicationNumber}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900 text-amber-300">
                        {STAGE_LABELS[app.status] || app.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="font-bold text-slate-900">{app.grantTitle}</div>
                    {app.funderDeadline && (
                      <div className="text-[11px] text-slate-500">Funder Deadline: {app.funderDeadline}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Upload Success Alert */}
        {uploadSuccess && (
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-4 text-emerald-800 text-xs flex items-center space-x-3 shadow-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <strong className="font-bold block">Document Uploaded Successfully!</strong>
              <span>Your file has been delivered and queued for officer verification.</span>
            </div>
          </div>
        )}

        {/* Requirements Grid & Upload Form */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Column: Requirements Checklist */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase text-slate-500 tracking-wider px-2">
              Required Documents ({requirements.length})
            </h2>

            <div className="space-y-1.5">
              {requirements.map(req => {
                const isSelected = req.id === activeReqId;
                const isUploaded = req.status === 'under_review' || req.status === 'uploaded';
                const isVerified = req.status === 'verified';
                const isRejected = req.status === 'correction_required';

                return (
                  <button
                    key={req.id}
                    onClick={() => setActiveReqId(req.id)}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition flex items-start justify-between ${
                      isSelected 
                        ? 'border-amber-500 bg-amber-50/50 shadow-xs' 
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="space-y-0.5 pr-2">
                      <strong className={`font-bold block text-xs ${isSelected ? 'text-slate-900' : 'text-slate-700'}`}>
                        {req.documentName}
                      </strong>
                      <span className="text-[10px] text-slate-400 block">{req.category}</span>
                    </div>

                    <div className="shrink-0 pt-0.5">
                      {isVerified ? (
                        <span className="p-1 rounded-full bg-emerald-100 text-emerald-700 block">
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : isUploaded ? (
                        <span className="p-1 rounded-full bg-blue-100 text-blue-700 block text-[9px] font-bold px-1.5">
                          Review
                        </span>
                      ) : isRejected ? (
                        <span className="p-1 rounded-full bg-rose-100 text-rose-700 block">
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 block mt-1" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Active Upload Pane */}
          <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
            {activeReq ? (
              <form onSubmit={handleUploadSubmit} className="space-y-5 text-xs">
                <div>
                  <div className="flex items-center space-x-2 text-amber-600 font-bold uppercase text-[10px] tracking-wider mb-1">
                    <span>Target Document</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeReq.documentName}
                  </h3>
                  <p className="text-slate-500 text-xs mt-1 leading-relaxed">
                    {activeReq.notes || 'Please upload the original or clear scanned copy of this document.'}
                  </p>
                </div>

                {/* Rejection Notice if applicable */}
                {activeReq.status === 'correction_required' && (
                  <div className="bg-rose-50 border border-rose-300 rounded-xl p-4 text-rose-800 text-xs space-y-1">
                    <strong className="font-bold flex items-center space-x-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Correction Requested by Advisor:</span>
                    </strong>
                    <p className="pl-5 text-rose-900">{activeReq.rejectionReason}</p>
                  </div>
                )}

                {/* File Dropzone */}
                <div className="border-2 border-dashed border-slate-300 hover:border-amber-500 rounded-2xl p-6 text-center space-y-3 bg-slate-50/50 transition">
                  <UploadCloud className="w-10 h-10 text-slate-400 mx-auto" />
                  <div>
                    <label className="cursor-pointer font-bold text-amber-600 hover:text-amber-700">
                      <span>Click to select file</span>
                      <input
                        type="file"
                        onChange={handleFileChange}
                        accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx"
                        className="hidden"
                      />
                    </label>
                    <span className="text-slate-500"> or drag and drop</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Accepted: PDF, PNG, JPG, Word (.docx), Excel (.xlsx) • Max 25MB
                  </p>
                </div>

                {/* Selected File Feedback */}
                {selectedFile && (
                  <div className="bg-white p-3.5 rounded-xl border border-amber-300 flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-2">
                      <FileText className="w-4 h-4 text-amber-600" />
                      <strong className="text-slate-900">{selectedFile.name}</strong>
                      <span className="text-slate-400 text-[11px]">({(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-slate-400 hover:text-slate-600 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Client Note */}
                <div>
                  <label className="font-bold text-slate-700 uppercase block mb-1">
                    Add Optional Note or Remarks
                  </label>
                  <textarea
                    rows="2"
                    value={clientNote}
                    onChange={(e) => setClientNote(e.target.value)}
                    placeholder="e.g. Scanned official copy from Registrar General with active 2026 renewal stamp..."
                    className="w-full border border-slate-300 rounded-lg p-2.5"
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={!selectedFile || isSubmitting}
                  className={`w-full py-3 rounded-xl font-bold text-xs transition shadow-sm ${
                    selectedFile && !isSubmitting
                      ? 'bg-slate-900 hover:bg-slate-800 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isSubmitting ? 'Uploading Document...' : 'Submit Document to Grant Team'}
                </button>
              </form>
            ) : (
              <p className="text-slate-400 py-12 text-center">Select a document requirement from the list on the left.</p>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 text-center text-[11px] text-slate-400">
        © 2026 KIA-START UP CONSULT • Encrypted Client Document Upload Portal
      </footer>
    </div>
  );
}

