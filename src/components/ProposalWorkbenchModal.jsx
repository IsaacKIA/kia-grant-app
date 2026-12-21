import React, { useState, useEffect } from 'react';
import {
  X, FileText, Calculator, CheckCircle2, Plus, Trash2,
  ShieldCheck, Save, AlertTriangle, Sparkles, Download, Printer, Wand2
} from 'lucide-react';
import { applicationService } from '../services/applicationService';
import { grantService } from '../services/grantService';
import { documentService } from '../services/documentService';
import { authService } from '../services/authService';
import {
  downloadProposalAsWord,
  openProposalPrintPdf,
  generateStructuredDraftOutline
} from '../utils/proposalExport';
import { toast } from './ToastProvider';

const NARRATIVE_SECTIONS = [
  {
    key: 'executiveSummary',
    label: '1. Executive Summary',
    hint: 'Concise 2-paragraph overview: who the client is, exact funding requested, and measurable 12-month outcome.',
    rows: 4
  },
  {
    key: 'problemContext',
    label: '2. Problem Statement & Ghana / Africa Context',
    hint: 'Specific market or community gap being addressed, backed by local evidence and alignment with funder priorities.',
    rows: 4
  },
  {
    key: 'implementationPlan',
    label: '3. Implementation Plan & Quarterly Milestones',
    hint: 'Concrete workplan across Q1–Q4, responsible leads, equipment/staffing deliverables, and procurement controls.',
    rows: 4
  },
  {
    key: 'impactSustainability',
    label: '4. Impact Metrics & Post-Grant Sustainability',
    hint: 'Jobs created (youth/women), revenue growth targets, environmental/social KPIs, and how operations sustain after grant close.',
    rows: 4
  }
];

const BUDGET_CATEGORIES = [
  'Equipment & Machinery',
  'Technology & Software',
  'Raw Materials & Inputs',
  'Training & Capacity Building',
  'Staffing & Technical Experts',
  'Marketing & Market Access',
  'Monitoring, Audit & Compliance'
];

function countWords(text) {
  const cleaned = String(text || '').trim();
  return cleaned ? cleaned.split(/\s+/).length : 0;
}

export default function ProposalWorkbenchModal({ application, onClose, onSaved }) {
  const [activeTab, setActiveTab] = useState('narrative'); // 'narrative' | 'budget' | 'readiness'
  const [draft, setDraft] = useState(() => ({
    executiveSummary: application?.proposalDraft?.executiveSummary || application?.proposalSummary || '',
    problemContext: application?.proposalDraft?.problemContext || '',
    implementationPlan: application?.proposalDraft?.implementationPlan || '',
    impactSustainability: application?.proposalDraft?.impactSustainability || ''
  }));
  const [budgetItems, setBudgetItems] = useState(() => {
    if (Array.isArray(application?.budgetItems) && application.budgetItems.length > 0) {
      return application.budgetItems;
    }
    return [
      {
        id: 'line-1',
        category: 'Equipment & Machinery',
        description: 'Core project delivery equipment / infrastructure',
        quantity: 1,
        unitCost: Number(application?.targetFundingAmount) || 50000
      }
    ];
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!application) return null;

  const grant = grantService.getGrantById(application.opportunityId);
  const currencySymbol = (grant?.currency || application.currency) === 'GHS'
    ? 'GH₵'
    : (grant?.currency || application.currency || 'USD');

  const docCompleteness = documentService.calculateCompleteness(application.caseId);
  const caseDocs = documentService.getCaseRequirements(application.caseId);

  const completedSections = NARRATIVE_SECTIONS.filter(s => countWords(draft[s.key]) >= 15).length;
  const narrativeProgress = Math.round((completedSections / NARRATIVE_SECTIONS.length) * 100);

  const totalBudget = budgetItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
    0
  );
  const estimatedSuccessFee = Math.round(totalBudget * 0.05);

  const isWithinFunderRange =
    !grant ||
    (totalBudget >= (grant.minFundingAmount || 0) &&
      totalBudget <= (grant.maxFundingAmount || Number.MAX_SAFE_INTEGER));

  const addBudgetRow = () => {
    setBudgetItems(prev => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        category: 'Training & Capacity Building',
        description: '',
        quantity: 1,
        unitCost: 0
      }
    ]);
  };

  const updateBudgetRow = (id, field, value) => {
    setBudgetItems(prev =>
      prev.map(row =>
        row.id === id
          ? { ...row, [field]: field === 'quantity' || field === 'unitCost' ? Number(value) : value }
          : row
      )
    );
  };

  const removeBudgetRow = (id) => {
    setBudgetItems(prev => (prev.length > 1 ? prev.filter(r => r.id !== id) : prev));
  };

  const handleAutoFillOutline = () => {
    const generated = generateStructuredDraftOutline({
      application,
      grant,
      totalBudget,
      currencySymbol
    });
    setDraft(prev => ({
      executiveSummary: prev.executiveSummary?.trim() ? prev.executiveSummary : generated.executiveSummary,
      problemContext: prev.problemContext?.trim() ? prev.problemContext : generated.problemContext,
      implementationPlan: prev.implementationPlan?.trim() ? prev.implementationPlan : generated.implementationPlan,
      impactSustainability: prev.impactSustainability?.trim() ? prev.impactSustainability : generated.impactSustainability
    }));
    toast.success('Structured grant outline populated into empty sections.');
  };

  const handleExportWord = () => {
    const currentUser = authService.getCurrentUser();
    downloadProposalAsWord({
      application,
      grant,
      draft,
      budgetItems,
      caseDocs,
      currencySymbol,
      officerName: currentUser?.fullName || 'KIA Grant Advisory Team'
    });
    toast.success('Branded Word (.doc) proposal downloaded.');
  };

  const handleExportPdf = () => {
    try {
      const currentUser = authService.getCurrentUser();
      openProposalPrintPdf({
        application,
        grant,
        draft,
        budgetItems,
        caseDocs,
        currencySymbol,
        officerName: currentUser?.fullName || 'KIA Grant Advisory Team'
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSave = async (submitToQa = false) => {
    if (submitToQa && completedSections < 2) {
      toast.warning('Complete at least 2 narrative sections (15+ words each) before submitting to Internal QA.');
      return;
    }
    if (submitToQa && totalBudget <= 0) {
      toast.warning('Please enter a valid milestone budget greater than 0 before submitting to Internal QA.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await applicationService.saveProposalWorkbench(application.id, {
        proposalDraft: draft,
        budgetItems,
        targetFundingAmount: totalBudget > 0 ? totalBudget : application.targetFundingAmount,
        submitToQa
      });
      toast.success(
        submitToQa
          ? `${application.applicationNumber} submitted to Internal QA Gate.`
          : `Proposal draft & milestone budget saved for ${application.applicationNumber}.`
      );
      if (onSaved) onSaved(updated);
      if (submitToQa) onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slideInRight bg-white w-full max-w-4xl h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-mono text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded">
                {application.applicationNumber}
              </span>
              <span className="text-[11px] font-medium text-slate-500">Proposal &amp; Budget Workbench</span>
            </div>
            <h2 className="text-base font-semibold text-slate-900 truncate">
              {application.clientName} &mdash; {application.grantTitle}
            </h2>
            {grant?.donorFocus && (
              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                <strong className="text-slate-700">Donor Focus:</strong> {grant.donorFocus}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            aria-label="Close proposal workbench"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('narrative')}
              className={`py-3 border-b-2 inline-flex items-center gap-1.5 transition ${
                activeTab === 'narrative'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Narrative ({narrativeProgress}%)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('budget')}
              className={`py-3 border-b-2 inline-flex items-center gap-1.5 transition ${
                activeTab === 'budget'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                Budget ({currencySymbol} {totalBudget.toLocaleString()})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('readiness')}
              className={`py-3 border-b-2 inline-flex items-center gap-1.5 transition ${
                activeTab === 'readiness'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Dossier Docs ({docCompleteness.verified}/{docCompleteness.total})</span>
            </button>
          </div>

          <span className="hidden sm:inline text-[11px] text-slate-500 tabular-nums">
            Deadline: <strong className="text-slate-800">{application.funderDeadline}</strong>
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          {activeTab === 'narrative' && (
            <div className="space-y-5">
              <div className="bg-amber-50/60 border border-amber-200/80 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] text-amber-950">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    {grant ? (
                      <>
                        <strong className="font-semibold">Funder Alignment Guide ({grant.fundingOrganization}):</strong>{' '}
                        {grant.donorFocus} &middot; Range: {currencySymbol} {grant.minFundingAmount.toLocaleString()} – {grant.maxFundingAmount.toLocaleString()}.
                      </>
                    ) : (
                      <span>Use the structured outline starter to scaffold empty narrative sections aligned with donor scoring rubrics.</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAutoFillOutline}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 font-semibold text-[11px] shrink-0 transition"
                >
                  <Wand2 className="w-3.5 h-3.5 text-amber-600" />
                  <span>Auto-Fill Empty Sections</span>
                </button>
              </div>

              {NARRATIVE_SECTIONS.map(sec => {
                const words = countWords(draft[sec.key]);
                return (
                  <div key={sec.key} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor={`prop-${sec.key}`} className="font-semibold text-slate-900 text-xs">
                        {sec.label}
                      </label>
                      <span className={`tabular-nums text-[11px] font-medium ${words >= 15 ? 'text-emerald-700' : 'text-slate-400'}`}>
                        {words} words
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">{sec.hint}</p>
                    <textarea
                      id={`prop-${sec.key}`}
                      rows={sec.rows}
                      value={draft[sec.key]}
                      onChange={(e) => setDraft(prev => ({ ...prev, [sec.key]: e.target.value }))}
                      placeholder="Write structured, verifiable grant narrative..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 focus:bg-white p-3 text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 transition"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'budget' && (
            <div className="space-y-4">
              {/* Budget Summary Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <span className="text-[11px] text-slate-500 block">Total Requested Budget</span>
                  <strong className="tabular-nums text-lg font-semibold text-slate-900">
                    {currencySymbol} {totalBudget.toLocaleString()}
                  </strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <span className="text-[11px] text-slate-500 block">Funder Eligible Range</span>
                  <strong className={`tabular-nums text-sm font-semibold ${isWithinFunderRange ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {grant
                      ? `${currencySymbol} ${grant.minFundingAmount.toLocaleString()} – ${grant.maxFundingAmount.toLocaleString()}`
                      : 'Flexible / Custom'}
                  </strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <span className="text-[11px] text-slate-500 block">Projected 5% Success Fee</span>
                  <strong className="tabular-nums text-sm font-semibold text-amber-800">
                    {currencySymbol} {estimatedSuccessFee.toLocaleString()}
                  </strong>
                </div>
              </div>

              {!isWithinFunderRange && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Current budget total falls outside the funder&apos;s published funding range. Adjust line items before QA submission.
                  </span>
                </div>
              )}

              {/* Line Items Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Category</th>
                      <th className="py-2.5 px-3 font-medium">Line Item Description</th>
                      <th className="py-2.5 px-3 font-medium w-20 text-right">Qty</th>
                      <th className="py-2.5 px-3 font-medium w-32 text-right">Unit Cost ({currencySymbol})</th>
                      <th className="py-2.5 px-3 font-medium w-32 text-right">Subtotal</th>
                      <th className="py-2.5 px-2 w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {budgetItems.map(row => {
                      const sub = (Number(row.quantity) || 0) * (Number(row.unitCost) || 0);
                      return (
                        <tr key={row.id}>
                          <td className="p-2">
                            <select
                              value={row.category}
                              onChange={(e) => updateBudgetRow(row.id, 'category', e.target.value)}
                              className="w-full border border-slate-200 rounded-md px-2 py-1.5 bg-white text-xs"
                            >
                              {BUDGET_CATEGORIES.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.description}
                              onChange={(e) => updateBudgetRow(row.id, 'description', e.target.value)}
                              placeholder="Specify deliverable..."
                              className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-xs"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min="1"
                              value={row.quantity}
                              onChange={(e) => updateBudgetRow(row.id, 'quantity', e.target.value)}
                              className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-xs text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min="0"
                              value={row.unitCost}
                              onChange={(e) => updateBudgetRow(row.id, 'unitCost', e.target.value)}
                              className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-xs text-right tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                            {sub.toLocaleString()}
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeBudgetRow(row.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition"
                              aria-label="Remove line item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={addBudgetRow}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Budget Line Item</span>
              </button>
            </div>
          )}

          {activeTab === 'readiness' && (
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-900">Client Supporting Dossier Status</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Verify mandatory documents before locking proposal for Team Leader QA.
                  </p>
                </div>
                <span className="tabular-nums text-sm font-semibold text-emerald-700">
                  {docCompleteness.percent}% Verified
                </span>
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
                {caseDocs.length === 0 ? (
                  <p className="p-4 text-slate-400 text-center">No document checklist generated for this case yet.</p>
                ) : (
                  caseDocs.map(doc => (
                    <div key={doc.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">{doc.documentName}</p>
                        <p className="text-[11px] text-slate-500">{doc.category}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${
                        doc.status === 'verified'
                          ? 'bg-emerald-50 text-emerald-700'
                          : doc.status === 'under_review'
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {doc.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-6 py-4 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            Narrative: <strong className="tabular-nums text-slate-800">{completedSections}/4 sections</strong> &middot; Budget:{' '}
            <strong className="tabular-nums text-slate-800">{currencySymbol} {totalBudget.toLocaleString()}</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportWord}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
              title="Download formatted Microsoft Word proposal package"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export Word</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
              title="Open print-ready executive proposal PDF"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSave(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-60 transition"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Draft'}</span>
            </button>
            {['opportunity_selected', 'proposal_preparation', 'budget_preparation'].includes(application.status) && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs disabled:opacity-60 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Submit to Internal QA Gate</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
