import React, { useState, useMemo, useEffect } from 'react';
import { 
  Clock, ShieldAlert, CheckCircle2, 
  Play, RefreshCw, Send, Sun, Copy, Mail, MessageSquare
} from 'lucide-react';
import { automationService, AUTOMATION_POLICIES } from '../services/automationService';
import { buildMilestoneClientUpdate, formatTeamMorningBriefWhatsApp } from '../utils/clientComms';
import { toast } from './ToastProvider';

export default function AutomationControlView({ syncVersion }) {
  const [logs, setLogs] = useState(() => automationService.getLogs());
  const [isRunning, setIsRunning] = useState(false);
  const [isSendingReminders, setIsSendingReminders] = useState(false);
  const [isSendingDigest, setIsSendingDigest] = useState(false);
  const [lastAuditResult, setLastAuditResult] = useState(null);
  const [lastReminderSummary, setLastReminderSummary] = useState(null);
  const [lastDigestResult, setLastDigestResult] = useState(null);
  const [selectedLogForDetails, setSelectedLogForDetails] = useState(null);

  useEffect(() => {
    setLogs(automationService.getLogs());
  }, [syncVersion]);

  const liveDigest = useMemo(() => automationService.buildMorningDigest(), [logs, syncVersion]);

  const handleDispatchDigest = async () => {
    setIsSendingDigest(true);
    try {
      const result = await automationService.dispatchMorningDigest();
      setLastDigestResult(result);
      setLogs(automationService.getLogs());
      if (result.deliveryStatus === 'sent') {
        toast.success('Morning Operations Brief emailed to leadership.');
      } else {
        toast.info('Morning Brief generated. Use Copy, Email, or WhatsApp below to share immediately.');
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSendingDigest(false);
    }
  };

  const handleCopyDigest = async () => {
    try {
      await navigator.clipboard.writeText(formatTeamMorningBriefWhatsApp(liveDigest));
      toast.success('Formatted WhatsApp Morning Brief copied to clipboard.');
    } catch {
      toast.error('Unable to access clipboard.');
    }
  };

  const handleRunAudit = async () => {
    setIsRunning(true);
    try {
      const result = await automationService.runOperationalAudit();
      setLastAuditResult(result);
      setLogs(automationService.getLogs());
      toast.success(`Operational audit complete: scanned ${result.casesScanned} cases.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSendReminders = async () => {
    setIsSendingReminders(true);
    try {
      const summary = await automationService.dispatchClientReminders();
      setLastReminderSummary(summary);
      setLogs(automationService.getLogs());
      toast.success(`Queued reminders for ${summary.totalQueued} client(s).`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSendingReminders(false);
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Compact Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Monitor quiet client files (7d/14d), upcoming grant deadlines, and dispatch client document reminders
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDispatchDigest}
            disabled={isSendingDigest}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 font-medium rounded-lg text-xs shadow-2xs transition disabled:opacity-50"
          >
            <Sun className="w-3.5 h-3.5 text-[#E5A00D]" />
            <span>{isSendingDigest ? 'Sending Brief...' : 'Send Morning Brief'}</span>
          </button>

          <button
            type="button"
            onClick={handleSendReminders}
            disabled={isSendingReminders}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 font-medium rounded-lg text-xs shadow-2xs transition disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isSendingReminders ? 'Sending...' : 'Send Client Reminders'}</span>
          </button>

          <button
            type="button"
            onClick={handleRunAudit}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-xs shadow-2xs transition disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#E5A00D]" />
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-[#E5A00D]" />
                <span>Run Operational Scan</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live 07:30 GMT Morning Operations Brief Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center">
              <Sun className="w-4 h-4 text-[#E5A00D]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daily Morning Operations Brief (07:30 GMT Schedule)
              </h3>
              <p className="text-[11px] text-slate-500">
                Zero-lapse snapshot for CEO &amp; Team Leader &middot; {liveDigest.dateLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDigest}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 transition"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Brief</span>
            </button>
            <a
              href={`mailto:info@kiastartupconsult.com?subject=${encodeURIComponent(`KIA Morning Operations Brief — ${liveDigest.dateLabel}`)}&body=${encodeURIComponent(liveDigest.plainText)}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 transition"
            >
              <Mail className="w-3 h-3" />
              <span>Email Brief</span>
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(formatTeamMorningBriefWhatsApp(liveDigest))}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-medium text-white transition"
            >
              <MessageSquare className="w-3 h-3" />
              <span>Share to Team WhatsApp</span>
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className={`p-3 rounded-lg border ${liveDigest.summary.urgentDeadlinesCount > 0 ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-50 border-slate-200/80'}`}>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">Deadlines (&le;14d)</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{liveDigest.summary.urgentDeadlinesCount}</span>
          </div>
          <div className={`p-3 rounded-lg border ${liveDigest.summary.stalledCasesCount > 0 ? 'bg-rose-50/70 border-rose-200' : 'bg-slate-50 border-slate-200/80'}`}>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">Stalled (&ge;7d)</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{liveDigest.summary.stalledCasesCount}</span>
          </div>
          <div className="p-3 rounded-lg border bg-slate-50 border-slate-200/80">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">Docs in QA</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{liveDigest.summary.pendingReviewDocsCount}</span>
          </div>
          <div className="p-3 rounded-lg border bg-slate-50 border-slate-200/80">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">Overdue Tasks</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{liveDigest.summary.overdueTasksCount}</span>
          </div>
          <div className="p-3 rounded-lg border bg-slate-50 border-slate-200/80">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">Pending Fees</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{liveDigest.summary.pendingPaymentsCount}</span>
          </div>
          <div className="p-3 rounded-lg border bg-slate-50 border-slate-200/80">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">Grant Links Check</span>
            <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{liveDigest.summary.staleGrantsCount}</span>
          </div>
        </div>

        {lastDigestResult && (
          <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-lg px-3 py-2 flex items-center justify-between">
            <span>
              Last brief generated at <strong className="font-mono text-slate-800">{new Date(lastDigestResult.generatedAt).toLocaleTimeString()}</strong> ({lastDigestResult.mode.replace(/_/g, ' ')})
            </span>
            <span className="text-emerald-700 font-semibold uppercase">{lastDigestResult.deliveryStatus.replace(/_/g, ' ')}</span>
          </div>
        )}
      </div>

      {lastReminderSummary && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-900 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <strong className="font-bold">Client Reminder Check Complete:</strong>{' '}
              {lastReminderSummary.totalQueued} client(s) need a follow-up
              {lastReminderSummary.sentEmailCount + lastReminderSummary.sentWhatsappCount > 0 && (
                <span> ({lastReminderSummary.sentEmailCount} email, {lastReminderSummary.sentWhatsappCount} WhatsApp auto-sent)</span>
              )}.
            </div>
            <span className="font-mono text-[11px] text-emerald-700">
              {new Date(lastReminderSummary.dispatchedAt).toLocaleTimeString()}
            </span>
          </div>

          {lastReminderSummary.reminders?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-emerald-200">
              {lastReminderSummary.reminders.map((r, idx) => {
                const comms = buildMilestoneClientUpdate({
                  milestone: r.reason === 'expiring_upload_link' ? 'expiring_upload_link' : 'missing_documents',
                  caseId: r.caseId,
                  clientName: r.clientName,
                  contactName: r.contactName,
                  email: r.email,
                  phone: r.whatsappPhone,
                  missingCount: r.missingCount,
                  uploadUrl: r.uploadUrl,
                  expiresAt: r.expiresAt
                });

                return (
                  <div key={idx} className="bg-white rounded-xl p-3 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <strong className="text-slate-900">{r.clientName}</strong>
                      <span className="text-slate-500 ml-2">
                        {r.reason === 'expiring_upload_link' ? 'Upload link expiring soon' : `${r.missingCount} missing document(s)`}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {comms.whatsappHref && (
                        <a
                          href={comms.whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition"
                        >
                          Send WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(comms.whatsappMessage);
                          toast.success(`Formatted WhatsApp reminder copied for ${r.clientName}.`);
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] transition"
                      >
                        Copy WhatsApp
                      </button>
                      {comms.mailtoHref && (
                        <a
                          href={comms.mailtoHref}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition"
                        >
                          Send Email
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Real-time Audit Trigger Results (if run) */}
      {lastAuditResult && (
        <div className="bg-white text-slate-900 rounded-xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <h3 className="font-semibold text-sm text-slate-900">Live Scan Execution Summary</h3>
            </div>
            <span className="text-xs font-mono text-slate-400">{new Date(lastAuditResult.runAt).toLocaleTimeString()} GMT</span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
              <span className="text-slate-500 block text-[11px] font-medium">Cases Scanned</span>
              <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{lastAuditResult.casesScanned}</span>
            </div>
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
              <span className="text-slate-500 block text-[11px] font-medium">Applications Scanned</span>
              <span className="tabular-nums text-lg font-semibold text-slate-900 mt-0.5 block">{lastAuditResult.applicationsScanned}</span>
            </div>
            <div className="bg-rose-50/70 p-3 rounded-lg border border-rose-200/80">
              <span className="text-rose-700 block text-[11px] font-medium">14-Day CEO Escalations</span>
              <span className="tabular-nums text-lg font-semibold text-rose-800 mt-0.5 block">
                {lastAuditResult.inactivityCeoEscalations.length}
              </span>
            </div>
            <div className="bg-amber-50/70 p-3 rounded-lg border border-amber-200/80">
              <span className="text-amber-800 block text-[11px] font-medium">Deadline Alerts</span>
              <span className="tabular-nums text-lg font-semibold text-amber-900 mt-0.5 block">
                {lastAuditResult.deadlineAlerts.length}
              </span>
            </div>
          </div>

          {/* Actionable Alerts Found */}
          {lastAuditResult.inactivityCeoEscalations.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 text-xs space-y-1">
              <span className="font-semibold text-rose-800 flex items-center space-x-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                <span>Executive Escalation Triggered for Dormant Cases:</span>
              </span>
              <ul className="list-disc list-inside text-rose-700 text-[11px] space-y-0.5 mt-1">
                {lastAuditResult.inactivityCeoEscalations.map((esc, i) => (
                  <li key={i}>
                    <strong>{esc.clientName}</strong>: Inactive for {esc.daysInactive} days. High-priority intervention task dispatched to Team Leader & CEO.
                  </li>
                ))}
              </ul>
            </div>
          )}

          {lastAuditResult.deadlineAlerts.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs space-y-1">
              <span className="font-semibold text-amber-900 flex items-center space-x-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Approaching Submission Deadlines:</span>
              </span>
              <ul className="list-disc list-inside text-amber-800 text-[11px] space-y-0.5 mt-1">
                {lastAuditResult.deadlineAlerts.map((d, i) => (
                  <li key={i}>
                    <strong>{d.clientName}</strong> targeting <em>{d.grantTitle}</em>: {d.daysUntilDeadline} days remaining (Closes {d.closingDate}).
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Automated Policies Matrix */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
        <h3 className="font-semibold text-slate-900 text-base mb-1">
          Active Scheduled Operational Policies
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Non-negotiable rules enforcing supervisory accountability, prompt client follow-up, and deadline compliance.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {AUTOMATION_POLICIES.map((pol) => (
            <div key={pol.id} className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                    {pol.frequency}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                </div>
                <h4 className="font-bold text-slate-900 text-xs mt-2">{pol.name}</h4>
                <p className="text-[11px] text-slate-600 mt-1">{pol.description}</p>
              </div>

              <div className="mt-3 pt-2 border-t border-slate-200 text-[11px] font-semibold text-slate-800">
                Action: <span className="font-normal text-slate-600">{pol.action}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Historical Audit Execution Logs */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <span className="font-bold text-slate-900 text-sm">Background Automation Audit History</span>
          <span className="text-xs text-slate-400 font-mono">{logs.length} logged events</span>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No manual or automated scans logged yet. Click "Run Scheduled Audit Now" above to initiate the first scan.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log.id} className="p-4 hover:bg-slate-50 transition flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono font-bold text-slate-500 text-[11px]">
                      {new Date(log.runAt).toLocaleDateString()} {new Date(log.runAt).toLocaleTimeString()}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[10px] border border-emerald-200">
                      SUCCESSFUL SCAN
                    </span>
                  </div>
                  <p className="text-slate-800 font-medium mt-1">{log.summary}</p>
                </div>

                <button
                  onClick={() => setSelectedLogForDetails(log)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-[11px] transition"
                >
                  View Trace
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Log Details Modal */}
      {selectedLogForDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-200">
              <h3 className="font-semibold text-slate-900 text-base">Automation Execution Trace</h3>
              <button onClick={() => setSelectedLogForDetails(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div><strong>Scan Timestamp:</strong> {selectedLogForDetails.runAt}</div>
                <div><strong>Log ID:</strong> <span className="font-mono">{selectedLogForDetails.id}</span></div>
              </div>

              <div>
                <span className="font-bold text-slate-700 block mb-1">Execution Findings:</span>
                <pre className="bg-slate-950 text-emerald-400 p-4 rounded-xl text-[11px] font-mono overflow-x-auto">
                  {JSON.stringify(selectedLogForDetails.details, null, 2)}
                </pre>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-100 text-right">
              <button
                onClick={() => setSelectedLogForDetails(null)}
                className="px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl"
              >
                Close Trace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
