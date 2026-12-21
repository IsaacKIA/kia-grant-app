import React, { useState } from 'react';
import {
  ArrowRight, ShieldCheck, FileCheck2, Target, Wallet, Link2, Lock
} from 'lucide-react';
import KiaLogo from './ui/KiaLogo';
import { RadialGauge } from './ui/DataVisuals';

export default function LandingPage({ onGoToLogin, onOpenClientToken }) {
  const [tokenInput, setTokenInput] = useState('');

  const handleOpenToken = (e) => {
    e.preventDefault();
    const cleaned = tokenInput.trim();
    if (!cleaned) return;
    if (cleaned.includes('token=')) {
      const match = cleaned.split('token=')[1]?.split('&')[0];
      if (match) {
        onOpenClientToken(match);
        return;
      }
    }
    onOpenClientToken(cleaned);
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] bg-architectural-grid text-slate-900 flex flex-col">
      {/* Editorial Top Bar */}
      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <KiaLogo size="md" />
            <span className="hidden sm:inline-block h-5 w-px bg-slate-200" />
            <span className="hidden sm:inline-block text-[11px] font-medium text-slate-500">
              Accra, Ghana &middot; Grant Advisory Practice
            </span>
          </div>

          <button
            type="button"
            onClick={onGoToLogin}
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-medium px-4 py-2 rounded-lg text-xs shadow-xs transition"
          >
            <Lock className="w-3.5 h-3.5 text-[#E5A00D]" />
            <span>Staff Sign In</span>
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Advisory Practice Positioning */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-medium shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Grant Operations &amp; Client Readiness Workspace</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.12]">
              Disciplined grant advisory, from readiness to award.
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Built for KIA-Start Up Consult teams and clients across Ghana and Africa. Verify supporting documents, match enterprises to open donor calls, enforce QA review gates, and reconcile fees in one auditable workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onGoToLogin}
                className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-medium px-5 py-3 rounded-lg text-sm shadow-xs transition"
              >
                <span>Open Staff Workspace</span>
                <ArrowRight className="w-4 h-4 text-amber-400" />
              </button>
            </div>

            {/* 3 Understated Practice Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-7 border-t border-slate-200/90">
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-xs">
                  <FileCheck2 className="w-4 h-4 text-amber-600" />
                  <span>Verified Dossiers</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Dynamic ORC, TIN, and banking checklists per applicant category with named officer ownership.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-xs">
                  <Target className="w-4 h-4 text-amber-600" />
                  <span>Ghana &amp; Africa Matching</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Vetted local and international funding calls matched rule-by-rule against client readiness.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-xs">
                  <Wallet className="w-4 h-4 text-amber-600" />
                  <span>Audited Controls</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Finance separation of duties on MoMo and bank receipts, plus internal QA gates before submission.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Client Secure Document Portal + Live Practice Proof */}
          <div className="lg:col-span-5 space-y-4">
            <div className="kia-card rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 rounded-md">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Client Document Portal</span>
                </span>
                <span className="text-[11px] text-slate-400">Password-less</span>
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
                  Submit Supporting Documents
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Clients do not need a staff account. Paste the secure upload link or code sent by your KIA Grant Officer below to upload files and check your application progress.
                </p>
              </div>

              <form onSubmit={handleOpenToken} className="space-y-3.5">
                <div>
                  <label htmlFor="client-upload-token" className="text-xs font-medium text-slate-700 block mb-1.5">
                    Upload Link or Access Code
                  </label>
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="client-upload-token"
                      name="clientToken"
                      type="text"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Paste link or token (e.g. tok_live_...)"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400 transition"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium rounded-lg text-xs shadow-xs transition"
                >
                  Open Secure Client Portal
                </button>
              </form>

              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 leading-relaxed">
                All uploads are encrypted in private storage and reviewed exclusively by your assigned KIA-Start Up Consult officer.
              </p>
            </div>

            {/* Subtle Executive Readiness Preview Strip */}
            <div className="kia-card rounded-xl px-5 py-4 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  20-Metric Readiness Engine
                </p>
                <p className="text-xs font-semibold text-slate-900">
                  44 Vetted Ghana &amp; Africa Grants Tracked
                </p>
                <p className="text-[11px] text-slate-500">
                  EU &middot; UNDP &middot; GEA &middot; Mastercard Foundation &middot; TEF
                </p>
              </div>
              <RadialGauge
                value={86}
                max={100}
                size={64}
                strokeWidth={6}
                color="#E5A00D"
                label="86"
                sublabel="Ready"
              />
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 py-4 text-center text-[11px] text-slate-400">
        &copy; 2026 KIA-Start Up Consult Ltd &middot; Accra, Ghana &middot; Confidential Operations &amp; Client Portal
      </footer>
    </div>
  );
}
