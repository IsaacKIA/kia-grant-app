import React from 'react';
import {
  AlertTriangle, Clock, CheckCircle2, Users, ArrowRight,
  UserPlus, Calendar, Award, ShieldAlert
} from 'lucide-react';
import { dashboardService } from '../services/dashboardService';
import { grantService } from '../services/grantService';
import { authService } from '../services/authService';
import { crmService } from '../services/crmService';
import { matchingService } from '../services/matchingService';
import { RadialGauge } from './ui/DataVisuals';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function CeoDashboardView({ onNavigateTab, onOpenNewClient, onOpenTeamManagement }) {
  const metrics = dashboardService.getCeoMetrics();
  const currentUser = authService.getCurrentUser();
  const firstName = (currentUser?.fullName || 'Team').split(' ')[0];

  const todayLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const openGrants = grantService
    .getGrants()
    .filter(g => g.status === 'verified_open')
    .sort((a, b) => (a.closingDate || '9999-12-31').localeCompare(b.closingDate || '9999-12-31'));

  const activeCases = crmService.getCases();
  const closingSoonGrants = openGrants.slice(0, 4).map(grant => ({
    grant,
    matchedCount: matchingService.getRecommendedClientsForGrant(grant, activeCases).length
  }));

  const funnelStages = [
    { label: 'Fee Pending / Onboarding', count: metrics.feePendingCount, color: 'bg-amber-500' },
    { label: 'Collecting Documents', count: metrics.awaitingDocumentation, color: 'bg-slate-600' },
    { label: 'Matching & Proposal Prep', count: metrics.readyForMatching, color: 'bg-emerald-600' }
  ];
  const maxFunnel = Math.max(1, metrics.activeEngagements, ...funnelStages.map(s => s.count));

  const feeTotal = metrics.verifiedFeesAmount + metrics.outstandingFeesAmount;
  const collectionPct = feeTotal > 0 ? Math.round((metrics.verifiedFeesAmount / feeTotal) * 100) : 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Calm Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
        <div>
          <p className="text-xs font-medium text-slate-500">{todayLabel}</p>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 mt-0.5">
            {getGreeting()}, {firstName}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Practice summary across active clients, verification queues, fee collection, and open grants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenTeamManagement && (
            <button
              type="button"
              onClick={onOpenTeamManagement}
              className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-medium transition inline-flex items-center gap-1.5 shadow-2xs"
            >
              <Users className="w-3.5 h-3.5 text-slate-500" />
              <span>Team &amp; Roles</span>
            </button>
          )}
          {metrics.quarantinedLegacyCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab('legacy_recovery')}
              className="h-9 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 text-xs font-medium transition inline-flex items-center gap-1.5 shadow-2xs"
            >
              <span>Old Records</span>
              <span className="tabular-nums px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-semibold">
                {metrics.quarantinedLegacyCount}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewClient}
            className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition inline-flex items-center gap-1.5 shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5 text-amber-400" />
            <span>Add New Client</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Engagements */}
        <button
          type="button"
          onClick={() => onNavigateTab('crm_cases')}
          className="text-left bg-white rounded-xl p-5 border border-slate-200/80 hover:border-slate-300 shadow-2xs transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Cases</span>
            <Users className="w-4 h-4 text-slate-400 group-hover:text-slate-600 transition" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-semibold text-slate-900 tracking-tight">
              {metrics.activeEngagements}
            </span>
            <span className="tabular-nums text-xs text-slate-400">of {metrics.totalClients} total</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Docs: <strong className="tabular-nums text-slate-700">{metrics.awaitingDocumentation}</strong></span>
            <span>Ready: <strong className="tabular-nums text-emerald-700">{metrics.readyForMatching}</strong></span>
          </div>
        </button>

        {/* Overdue Tasks */}
        <button
          type="button"
          onClick={() => onNavigateTab('tasks')}
          className="text-left bg-white rounded-xl p-5 border border-slate-200/80 hover:border-slate-300 shadow-2xs transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Overdue Tasks</span>
            <Clock className={`w-4 h-4 ${metrics.overdueTasksCount > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className={`tabular-nums text-2xl font-semibold tracking-tight ${metrics.overdueTasksCount > 0 ? 'text-rose-700' : 'text-slate-900'}`}>
              {metrics.overdueTasksCount}
            </span>
            <span className="tabular-nums text-xs text-slate-400">{metrics.tasksDueTodayCount} due today</span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>L1 Team Lead: <strong className="tabular-nums text-amber-700">{metrics.level1EscalationsCount}</strong></span>
            <span>L2 CEO: <strong className="tabular-nums text-rose-700">{metrics.level2CeoEscalationsCount}</strong></span>
          </div>
        </button>

        {/* Confirmed Fees */}
        <button
          type="button"
          onClick={() => onNavigateTab('finance')}
          className="text-left bg-white rounded-xl p-5 border border-slate-200/80 hover:border-slate-300 shadow-2xs transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Confirmed Fees</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1">
            <span className="text-xs font-medium text-slate-400">GH₵</span>
            <span className="tabular-nums text-2xl font-semibold text-slate-900 tracking-tight">
              {metrics.verifiedFeesAmount.toLocaleString()}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Outstanding: <strong className="tabular-nums text-slate-700">GH₵ {metrics.outstandingFeesAmount.toLocaleString()}</strong></span>
            <span className="tabular-nums font-medium text-emerald-700">{collectionPct}%</span>
          </div>
        </button>

        {/* Stalled Cases / Open Grants */}
        <button
          type="button"
          onClick={() => onNavigateTab(metrics.inactiveCasesCount > 0 ? 'automation' : 'grants')}
          className="text-left bg-white rounded-xl p-5 border border-slate-200/80 hover:border-slate-300 shadow-2xs transition group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              {metrics.inactiveCasesCount > 0 ? 'Stalled Cases (>7d)' : 'Open Grant Calls'}
            </span>
            {metrics.inactiveCasesCount > 0
              ? <AlertTriangle className="w-4 h-4 text-amber-500" />
              : <Award className="w-4 h-4 text-amber-600" />}
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-semibold text-slate-900 tracking-tight">
              {metrics.inactiveCasesCount > 0 ? metrics.inactiveCasesCount : openGrants.length}
            </span>
            <span className="text-xs text-slate-400">
              {metrics.inactiveCasesCount > 0 ? 'need follow-up' : 'verified Ghana & Africa'}
            </span>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>{metrics.inactiveCasesCount > 0 ? 'Check inactivity radar' : 'All cases active'}</span>
            <ArrowRight className="w-3 h-3 text-slate-400 group-hover:translate-x-0.5 transition" />
          </div>
        </button>
      </div>

      {/* Priority Attention Queue (Restrained, High-Signal) */}
      {metrics.criticalAttentionItems.length > 0 && (
        <section className="bg-white rounded-xl border border-rose-200/80 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 bg-rose-50/50 border-b border-rose-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h3 className="text-xs font-semibold text-slate-900">
                Requires Immediate Attention
              </h3>
              <span className="tabular-nums px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-semibold">
                {metrics.criticalAttentionItems.length}
              </span>
            </div>
            <span className="text-[11px] text-slate-500">Escalated or stalled items</span>
          </div>

          <div className="divide-y divide-slate-100">
            {metrics.criticalAttentionItems.slice(0, 5).map((item, idx) => (
              <div key={idx} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${item.severity === 'critical' ? 'bg-rose-600' : 'bg-amber-500'}`} />
                    <p className="text-xs font-semibold text-slate-900 truncate">{item.title}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 pl-3.5 truncate">{item.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab(item.linkTab)}
                  className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Middle 2-Column Insights: Pipeline Distribution + Closing Soon Grants */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Client Pipeline Breakdown */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 shadow-2xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Client Pipeline Breakdown</h3>
                <p className="text-[11px] text-slate-500">Distribution of active engagements by stage</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('crm_cases')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
              >
                <span>View all</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-4">
              {funnelStages.map(stage => {
                const widthPct = Math.round((stage.count / maxFunnel) * 100);
                return (
                  <div key={stage.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600 font-medium">{stage.label}</span>
                      <span className="tabular-nums font-semibold text-slate-900">{stage.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${stage.color} transition-all duration-300`}
                        style={{ width: `${Math.max(widthPct, stage.count > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-medium text-slate-500 block">Fee Collection Health</span>
              <span className="tabular-nums text-xs font-semibold text-slate-900">
                GH₵ {metrics.verifiedFeesAmount.toLocaleString()} confirmed
              </span>
              <span className="block tabular-nums text-[11px] text-slate-400">
                GH₵ {metrics.outstandingFeesAmount.toLocaleString()} outstanding
              </span>
            </div>
            <RadialGauge
              value={collectionPct}
              max={100}
              size={64}
              strokeWidth={6}
              color={collectionPct >= 70 ? '#059669' : '#E5A00D'}
              label={`${collectionPct}%`}
            />
          </div>
        </div>

        {/* Right: Closing Soon Ghana & Africa Grant Calls */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 shadow-2xs p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Closing Soon — Grant Openings</h3>
              <p className="text-[11px] text-slate-500">Earliest verified Ghana &amp; Africa deadlines ({openGrants.length} open)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('grants')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              <span>All openings</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {closingSoonGrants.map(({ grant, matchedCount }) => (
              <div
                key={grant.id}
                onClick={() => onNavigateTab('grants')}
                className="py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg cursor-pointer transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold text-slate-900 truncate">{grant.title}</p>
                    {matchedCount > 0 && (
                      <span className="shrink-0 tabular-nums px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-semibold">
                        {matchedCount} match{matchedCount > 1 ? 'es' : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate">
                    {grant.fundingOrganization} &middot; {grant.currency === 'GHS' ? 'GH₵' : grant.currency} {grant.maxFundingAmount.toLocaleString()}
                  </p>
                </div>
                <div className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-1 rounded-md tabular-nums">
                  <Calendar className="w-3 h-3 text-slate-400" />
                  <span>{grant.closingDate}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Staff Workload & Accountability Matrix */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Team Workload &amp; Accountability</h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Live case ownership, pending assignments, and SLA status per officer.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('tasks')}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
          >
            <span>All tasks</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 text-[11px] border-b border-slate-200/70">
              <tr>
                <th className="py-2.5 px-5 font-medium">Officer</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 font-medium text-right">Active Cases</th>
                <th className="py-2.5 px-4 font-medium text-right">Pending Tasks</th>
                <th className="py-2.5 px-4 font-medium text-right">Overdue</th>
                <th className="py-2.5 px-4 font-medium text-right">Escalations</th>
                <th className="py-2.5 px-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metrics.staffWorkload.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 px-5 text-center text-xs text-slate-400">
                    No grant officers provisioned yet. Use <strong>Team &amp; Roles</strong> to add staff.
                  </td>
                </tr>
              ) : (
                metrics.staffWorkload.map((staff) => (
                  <tr key={staff.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-5 font-medium text-slate-900">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold flex items-center justify-center text-[11px] shrink-0">
                          {staff.name.split(' ').filter(Boolean).slice(0, 2).map(n => n[0]).join('')}
                        </div>
                        <span>{staff.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-500">{staff.role}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-800">
                      {staff.activeCasesCount}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-medium text-slate-800">
                      {staff.pendingTasksCount}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span className={`inline-block px-2 py-0.5 rounded-md font-medium text-[11px] ${
                        staff.overdueTasksCount > 0
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}>
                        {staff.overdueTasksCount}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      <span className={`inline-block px-2 py-0.5 rounded-md font-medium text-[11px] ${
                        staff.urgentEscalationsCount > 0
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {staff.urgentEscalationsCount}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('tasks')}
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 underline decoration-slate-300 underline-offset-2"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
