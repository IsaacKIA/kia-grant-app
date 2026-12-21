import React, { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, ShieldCheck, CheckCircle2, Link2, Lock, Sparkles
} from 'lucide-react';
import KiaLogo from './ui/KiaLogo';
import { RadialGauge } from './ui/DataVisuals';

const ECOSYSTEM_DONORS = [
  'European Union',
  'UNDP Timbuktoo',
  'Mastercard Foundation',
  'Ghana Enterprises Agency',
  'Tony Elumelu Foundation',
  'UNESCO'
];

export default function LandingPage({ onGoToLogin, onOpenClientToken }) {
  const [tokenInput, setTokenInput] = useState('');
  const [showClientPortal, setShowClientPortal] = useState(false);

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
    <div className="min-h-screen bg-[#fafaf9] text-slate-900 flex flex-col relative overflow-x-hidden">
      {/* Subtle Ambient Architectural Light + Fine Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-architectural-grid"
        style={{
          maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85), transparent 95%)',
          WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.85), transparent 95%)'
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 right-[10%] w-[520px] h-[520px] rounded-full blur-3xl opacity-25"
        style={{ background: 'radial-gradient(circle, rgba(229,160,13,0.42) 0%, rgba(250,250,249,0) 70%)' }}
      />

      {/* Floating Glass Header */}
      <header className="relative z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl sticky top-0">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <KiaLogo size="md" />
            <span className="hidden md:inline-block h-4 w-px bg-slate-200" />
            <span className="hidden md:inline-block text-[11px] font-medium tracking-wide text-slate-400 uppercase">
              Accra, Ghana
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowClientPortal(prev => !prev)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 transition"
            >
              <Link2 className="w-3.5 h-3.5 text-slate-400" />
              <span>Client Portal</span>
            </button>
            <button
              type="button"
              onClick={onGoToLogin}
              className="inline-flex items-center gap-2 bg-slate-950 hover:bg-slate-800 text-white font-medium px-4 py-2 rounded-full text-xs shadow-xs transition"
            >
              <Lock className="w-3 h-3 text-[#E5A00D]" />
              <span>Staff Sign In</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-20 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Left: Ultra-Clean Editorial Statement */}
          <div className="lg:col-span-6 space-y-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200/90 shadow-2xs text-[11px] font-medium text-slate-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Ghana &amp; Africa Grant Advisory Platform</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-semibold tracking-[-0.03em] text-slate-950 leading-[1.06]">
              Grant capital,{' '}
              <span
                className="font-normal italic text-slate-800"
                style={{ fontFamily: "'Instrument Serif', Georgia, serif", fontSize: '1.12em' }}
              >
                disciplined
              </span>{' '}
              from readiness to award.
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-500 leading-relaxed max-w-md">
              One private workspace for KIA-Start Up Consult teams and founders to verify dossiers, match open donor calls, and win institutional funding.
            </p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onGoToLogin}
                className="group inline-flex items-center gap-2 bg-slate-950 hover:bg-slate-800 text-white font-medium px-6 py-3 rounded-full text-sm shadow-sm transition"
              >
                <span>Open Staff Workspace</span>
                <ArrowRight className="w-4 h-4 text-[#E5A00D] group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => setShowClientPortal(prev => !prev)}
                className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 font-medium px-5 py-3 rounded-full text-sm shadow-2xs transition"
              >
                <span>Client Upload Link</span>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Expandable Inline Client Portal Drawer (Clean, Zero Clutter) */}
            {showClientPortal && (
              <form
                onSubmit={handleOpenToken}
                className="animate-fadeIn bg-white border border-slate-200/90 rounded-2xl p-4 shadow-md max-w-md space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <label htmlFor="client-upload-token" className="text-xs font-semibold text-slate-900">
                    Client Secure Portal Access
                  </label>
                  <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                    No password needed
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    id="client-upload-token"
                    name="clientToken"
                    type="text"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="Paste upload link or token..."
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-950 hover:bg-slate-800 text-white text-xs font-medium rounded-xl transition shrink-0"
                  >
                    Open
                  </button>
                </div>
              </form>
            )}

            {/* Minimal Proof Metrics */}
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200/80 max-w-md">
              <div>
                <span className="tabular-nums text-xl font-semibold text-slate-950 block">44</span>
                <span className="text-[11px] text-slate-500">Vetted Calls</span>
              </div>
              <div>
                <span className="tabular-nums text-xl font-semibold text-slate-950 block">20-Pt</span>
                <span className="text-[11px] text-slate-500">Readiness Matrix</span>
              </div>
              <div>
                <span className="tabular-nums text-xl font-semibold text-slate-950 block">16</span>
                <span className="text-[11px] text-slate-500">Ghana Regions</span>
              </div>
            </div>
          </div>

          {/* Right: Bespoke Interactive Workspace Preview Composition */}
          <div className="lg:col-span-6 relative">
            {/* Soft Gold Halo behind Preview */}
            <div
              aria-hidden="true"
              className="absolute -inset-4 rounded-3xl opacity-40 blur-2xl pointer-events-none"
              style={{ background: 'linear-gradient(135deg, rgba(229,160,13,0.18), rgba(15,23,42,0.06))' }}
            />

            <div className="relative bg-white rounded-3xl border border-slate-200/90 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.10)] overflow-hidden">
              {/* Mock Window Top Bar */}
              <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                  <span className="ml-2 font-mono text-[10px] text-slate-400">grantapp.kiastartupconsult.com</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-full">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Live Workspace</span>
                </span>
              </div>

              {/* Preview Body */}
              <div className="p-6 space-y-5">
                {/* Readiness + Verified Dossier Row */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#fafaf9] border border-slate-200/70">
                  <div className="space-y-1.5">
                    <span className="font-mono text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded">
                      KIA-2026-014
                    </span>
                    <p className="text-sm font-semibold text-slate-900">Client Readiness Dossier</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> ORC Verified
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Bank &amp; TIN
                      </span>
                    </div>
                  </div>
                  <RadialGauge
                    value={88}
                    max={100}
                    size={76}
                    strokeWidth={6}
                    color="#E5A00D"
                    label="88"
                    sublabel="/ 100"
                  />
                </div>

                {/* Live Matched Grant Cards */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-500 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#E5A00D]" />
                      <span>Auto-Matched Opportunities</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">Ghana &amp; Africa</span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200/80 bg-white flex items-center justify-between gap-3 hover:border-slate-300 transition">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        AgrEcoNUS+ / LEAP Value Chains (Ghana)
                      </p>
                      <p className="text-[11px] text-slate-500">Italian Cooperation / EU &middot; Sub-grants to EUR 60,000</p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                      Eligible
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200/80 bg-white flex items-center justify-between gap-3 hover:border-slate-300 transition">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        UNDP Timbuktoo GreenTech Launchpad
                      </p>
                      <p className="text-[11px] text-slate-500">UNDP Africa &middot; Equity-free acceleration</p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-semibold">
                      Open
                    </span>
                  </div>
                </div>

                {/* Compact Direct Client Upload Bar */}
                <form
                  onSubmit={handleOpenToken}
                  className="pt-4 border-t border-slate-100 flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="Have a client upload link? Paste here..."
                      className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200/90 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 transition"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium transition shrink-0"
                  >
                    Upload
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>

        {/* Quiet Donor Ecosystem Strip */}
        <div className="mt-16 pt-8 border-t border-slate-200/70">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400 text-center mb-4">
            Tracking Verified Funding Programs Across
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2.5 text-xs font-medium text-slate-400">
            {ECOSYSTEM_DONORS.map(name => (
              <span key={name} className="hover:text-slate-700 transition cursor-default">
                {name}
              </span>
            ))}
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-200/70 bg-white/60 py-4 text-center text-[11px] text-slate-400">
        &copy; 2026 KIA-Start Up Consult Ltd &middot; Accra, Ghana
      </footer>
    </div>
  );
}
