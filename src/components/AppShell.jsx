import React, { useState } from 'react';
import {
  LayoutDashboard, Users, FileText, CheckSquare, TrendingUp,
  Award, Target, Calculator, Wallet, Zap, BarChart3, Database,
  Search, Plus, Lock, LogOut, Menu, X, UserCog
} from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      { id: 'ceo_dashboard', label: 'Overview', icon: LayoutDashboard },
      { id: 'crm_cases', label: 'Clients', icon: Users, badgeKey: 'clients' },
      { id: 'documents', label: 'Documents', icon: FileText, badgeKey: 'docs' },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare, badgeKey: 'tasks' }
    ]
  },
  {
    label: 'Grants Engine',
    items: [
      { id: 'grants', label: 'Grant Openings', icon: Award },
      { id: 'matcher', label: 'Match Grants', icon: Target },
      { id: 'pipeline', label: 'Applications', icon: TrendingUp },
      { id: 'calculator', label: 'Readiness Check', icon: Calculator }
    ]
  },
  {
    label: 'Practice & Control',
    items: [
      { id: 'finance', label: 'Payments & Fees', icon: Wallet },
      { id: 'automation', label: 'Reminders', icon: Zap },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'legacy_recovery', label: 'Old Records', icon: Database }
    ]
  }
];

const PAGE_TITLES = {
  ceo_dashboard: { title: 'Executive Overview', subtitle: 'Operations, workload, and pipeline summary' },
  crm_cases: { title: 'Client Cases', subtitle: 'Registered organizations, onboarding, and case ownership' },
  documents: { title: 'Document Hub', subtitle: 'Verification queue and secure client upload links' },
  tasks: { title: 'Tasks & Accountability', subtitle: 'Officer assignments, SLAs, and supervisory escalations' },
  grants: { title: 'Grant Openings', subtitle: 'Vetted Ghana & Africa funding opportunities' },
  matcher: { title: 'Eligibility Matcher', subtitle: 'Rule-by-rule client-to-grant qualification engine' },
  pipeline: { title: 'Applications Pipeline', subtitle: 'Drafting, QA gate sign-off, and submission tracking' },
  calculator: { title: 'Readiness Diagnostic', subtitle: '20-metric institutional grant readiness matrix' },
  finance: { title: 'Payments & Fees', subtitle: 'Engagement fees, success fee invoices, and reconciliation' },
  automation: { title: 'Reminders & Radar', subtitle: 'Inactivity monitoring and client notification dispatch' },
  reports: { title: 'Operational Reports', subtitle: 'Exportable practice metrics and client assessments' },
  legacy_recovery: { title: 'Legacy Records', subtitle: 'Quarantined baseline clients awaiting reconciliation' }
};

export default function AppShell({
  activeTab,
  setActiveTab,
  currentUser,
  clientCount,
  verifiedFees,
  overdueTasksCount,
  underReviewDocsCount = 0,
  onOpenNewClient,
  onOpenSearch,
  onOpenTeamManagement,
  onOpenChangePassword,
  onSignOut,
  children
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pageMeta = PAGE_TITLES[activeTab] || PAGE_TITLES.ceo_dashboard;

  const initials = (currentUser?.fullName || 'KS')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('');

  const getBadge = (badgeKey) => {
    if (badgeKey === 'clients' && clientCount > 0) {
      return <span className="tabular-nums text-[11px] font-medium text-slate-500">{clientCount}</span>;
    }
    if (badgeKey === 'docs' && underReviewDocsCount > 0) {
      return (
        <span className="tabular-nums px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-800">
          {underReviewDocsCount}
        </span>
      );
    }
    if (badgeKey === 'tasks' && overdueTasksCount > 0) {
      return (
        <span className="tabular-nums px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-100 text-rose-700">
          {overdueTasksCount}
        </span>
      );
    }
    return null;
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90">
      {/* Brand Lockup */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveTab('ceo_dashboard');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-amber-400 font-bold text-xs tracking-tight shrink-0">
            KIA
          </div>
          <div className="leading-tight min-w-0">
            <span className="block text-sm font-semibold text-slate-900 tracking-tight truncate">
              KIA-Start Up
            </span>
            <span className="block text-[11px] text-slate-500 truncate">
              Grant Advisory
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV_GROUPS.map(group => (
          <div key={group.label}>
            <p className="px-2.5 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white font-medium shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {!isActive && getBadge(item.badgeKey)}
                    {isActive && item.badgeKey === 'tasks' && overdueTasksCount > 0 && (
                      <span className="tabular-nums px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/20 text-rose-200">
                        {overdueTasksCount}
                      </span>
                    )}
                    {isActive && item.badgeKey === 'docs' && underReviewDocsCount > 0 && (
                      <span className="tabular-nums px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-400/20 text-amber-200">
                        {underReviewDocsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Account & Team Footer */}
      {currentUser && (
        <div className="p-3 border-t border-slate-200/80 bg-slate-50/70 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-8 h-8 rounded-full bg-slate-900 text-amber-400 text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">{currentUser.fullName}</p>
              <p className="text-[11px] text-slate-500 truncate">{currentUser.roleLabel}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 pt-1">
            {onOpenTeamManagement && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenTeamManagement();
                }}
                className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[10px] font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition"
                title={currentUser.role === 'ceo' ? 'Manage Team & Roles' : 'View Team Directory'}
              >
                <UserCog className="w-3.5 h-3.5 mb-0.5 text-slate-500" />
                <span>Team</span>
              </button>
            )}
            {onOpenChangePassword && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenChangePassword();
                }}
                className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[10px] font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition"
                title="Change Password"
              >
                <Lock className="w-3.5 h-3.5 mb-0.5 text-slate-500" />
                <span>Password</span>
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[10px] font-medium text-slate-600 hover:text-rose-700 hover:bg-rose-50/70 border border-transparent hover:border-rose-200/60 transition"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5 mb-0.5 text-slate-500" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f7f8fa]">
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full shadow-xl">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Minimal Sticky Topbar */}
        <header className="no-print sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-slate-900 truncate">{pageMeta.title}</h1>
              <p className="hidden sm:block text-[11px] text-slate-500 truncate">{pageMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Subtle Live Cloud Sync & Verified Fees Summary */}
            <div className="hidden xl:flex items-center gap-3 pr-2 border-r border-slate-200 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseConfigured ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span className="text-[11px] font-medium">{isSupabaseConfigured ? 'Cloud Synced' : 'Local Mode'}</span>
              </span>
              <span className="tabular-nums text-[11px] font-medium text-slate-600">
                Confirmed Fees: <strong className="text-slate-900">GH₵ {(verifiedFees || 0).toLocaleString()}</strong>
              </span>
            </div>

            {onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                className="flex items-center gap-2 h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-slate-300 text-slate-500 hover:text-slate-800 text-xs transition"
                title="Quick Search (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Search...</span>
                <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white text-slate-400 rounded border border-slate-200">
                  ⌘K
                </kbd>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenNewClient}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>New Client</span>
            </button>
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>

        {/* Quiet Footer */}
        <footer className="no-print border-t border-slate-200/70 bg-white/60 py-3.5 px-6 text-center text-[11px] text-slate-400">
          KIA-Start Up Consult &middot; Accra, Ghana &middot; Grant Advisory &amp; Readiness Operations
        </footer>
      </div>
    </div>
  );
}
