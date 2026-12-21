/**
 * KIA Grant Management System 2.0 - Automation & Escalation Service
 * 
 * Scheduled Operational Radar:
 * 1. Inactivity Detection: flags cases dormant for >7 days (Warning) and >14 days (CEO Escalation).
 * 2. Grant Deadline Monitoring: 14, 7, 3, 1-day urgency alerts for pending applications.
 * 3. Document Completeness Radar: detects clients with incomplete checklists >3 days post-onboarding.
 * 4. Background Audit Runner: automated trigger simulation creating actionable tasks for officers.
 */

import { crmService } from './crmService';
import { applicationService } from './applicationService';
import { documentService } from './documentService';
import { taskService } from './taskService';
import { auditService } from './auditService';
import { grantService } from './grantService';
import { financeService } from './financeService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AUTOMATION_LOGS_STORAGE_KEY = 'kia_automation_logs_v2';

export const AUTOMATION_POLICIES = [
  {
    id: 'pol-01',
    name: 'Case Inactivity Warning (7 Days)',
    frequency: 'Daily at 08:00 GMT',
    description: 'Generates warning alert if an active case has no logged activity for over 7 days.',
    action: 'Flags case and notifies assigned officer.'
  },
  {
    id: 'pol-02',
    name: 'Case Inactivity CEO Escalation (14 Days)',
    frequency: 'Daily at 08:00 GMT',
    description: 'Generates executive escalation directly to CEO and Team Leader if an active case has no activity for over 14 days.',
    action: 'Creates urgent priority-high management intervention task.'
  },
  {
    id: 'pol-03',
    name: 'Grant Submission Deadline Radar (14d, 7d, 3d, 1d)',
    frequency: 'Daily at 07:30 GMT',
    description: 'Monitors closing dates of active proposals and issues countdown alerts to drafting officers.',
    action: 'Increases task priority and notifies Team Leader when <3 days remain.'
  },
  {
    id: 'pol-04',
    name: 'Missing Client Documents Chase Trigger',
    frequency: 'Every 48 Hours',
    description: 'Identifies clients onboarded >3 days with unsubmitted mandatory documentation.',
    action: 'Queues WhatsApp/SMS/Email document reminder link.'
  },
  {
    id: 'pol-05',
    name: 'Overdue Task Supervisory Auto-Escalation',
    frequency: 'Hourly',
    description: 'Escalates overdue tasks to Team Leader after 1 business day, and to CEO after 3 business days.',
    action: 'Promotes task escalation level and sends system notification.'
  },
  {
    id: 'pol-06',
    name: 'Morning Executive Operations Brief',
    frequency: 'Daily at 07:30 GMT',
    description: 'Emails CEO & Team Leader a unified summary of approaching deadlines (<=14d), stalled cases, docs awaiting QA, and pending payments.',
    action: 'Dispatches server-side digest via daily-operations-digest Edge Function.'
  }
];

class AutomationService {
  constructor() {
    this.logs = this.loadLogs();
  }

  loadLogs() {
    try {
      const data = localStorage.getItem(AUTOMATION_LOGS_STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Failed to load automation logs:', e);
    }
    return [];
  }

  saveLogs(logs) {
    this.logs = logs;
    try {
      localStorage.setItem(AUTOMATION_LOGS_STORAGE_KEY, JSON.stringify(logs));
    } catch (e) {
      console.error('Failed to save automation logs:', e);
    }
  }

  getLogs() {
    return [...this.logs];
  }

  /**
   * Runs the comprehensive operational audit scanner across all active cases,
   * applications, and document queues.
   */
  async runOperationalAudit() {
    const cases = crmService.getCases();
    const applications = applicationService.getApplications();
    const grants = grantService.getGrants();
    const now = new Date();

    const auditResults = {
      runAt: now.toISOString(),
      casesScanned: cases.length,
      applicationsScanned: applications.length,
      inactivityWarnings: [],
      inactivityCeoEscalations: [],
      deadlineAlerts: [],
      documentChaseAlerts: [],
      expiringLinkAlerts: [],
      tasksCreatedCount: 0
    };

    // 1. SCAN CASES FOR INACTIVITY
    for (const c of cases) {
      if (c.status === 'archived' || c.status === 'dormant') continue;

      const lastActivity = c.lastActivityAt ? new Date(c.lastActivityAt) : new Date(c.onboardingDate || now);
      const daysInactive = Math.floor((now.getTime() - lastActivity.getTime()) / (1000 * 60 * 60 * 24));

      if (daysInactive >= 14) {
        auditResults.inactivityCeoEscalations.push({
          caseId: c.id,
          clientName: c.tradingName,
          officerId: c.currentOfficerId,
          daysInactive
        });

        // Ensure high priority escalation task exists
        const existingTasks = taskService.getTasksByCaseId(c.id);
        const hasEscalationTask = existingTasks.some(t => t.title.includes('CRITICAL INACTIVITY ESCALATION') && t.status !== 'completed');
        
        if (!hasEscalationTask) {
          await taskService.createTask({
            caseId: c.id,
            clientName: c.tradingName,
            title: `CRITICAL INACTIVITY ESCALATION: ${c.tradingName} (${daysInactive} days dormant)`,
            description: `Automated Radar detected that case ${c.caseNumber} has had zero staff or client activity for ${daysInactive} days. Immediate CEO & Team Leader intervention required.`,
            assignedToId: c.currentOfficerId,
            dueDate: new Date(now.getTime() + 1 * 86400000).toISOString().split('T')[0],
            priority: 'urgent'
          });
          auditResults.tasksCreatedCount++;
        }
      } else if (daysInactive >= 7) {
        auditResults.inactivityWarnings.push({
          caseId: c.id,
          clientName: c.tradingName,
          officerId: c.currentOfficerId,
          daysInactive
        });
      }
    }

    // 2. SCAN APPLICATIONS FOR DEADLINES
    for (const app of applications) {
      if (app.status === 'submitted' || app.status === 'awarded' || app.status === 'rejected') {
        continue;
      }

      const grant = grants.find(g => g.id === app.opportunityId);
      const closingDateStr = app.funderDeadline || grant?.closingDate;
      if (!closingDateStr) continue;

      const closingDate = new Date(closingDateStr);
      const daysUntilDeadline = Math.ceil((closingDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (daysUntilDeadline <= 14) {
        const severity = daysUntilDeadline <= 3 ? 'urgent' : (daysUntilDeadline <= 7 ? 'high' : 'medium');
        auditResults.deadlineAlerts.push({
          applicationId: app.id,
          applicationNumber: app.applicationNumber,
          clientName: app.clientName,
          grantTitle: app.grantTitle,
          daysUntilDeadline,
          closingDate: closingDateStr,
          stage: app.status,
          severity
        });

        if (daysUntilDeadline <= 3 && app.status !== 'internal_review' && app.status !== 'approved_for_submission') {
          // Check if urgent deadline task already exists
          const existingTasks = taskService.getTasksByCaseId(app.caseId);
          const hasDeadlineTask = existingTasks.some(t => t.title.includes('DEADLINE CRITICAL') && t.status !== 'completed');

          if (!hasDeadlineTask) {
            await taskService.createTask({
              caseId: app.caseId,
              clientName: app.clientName,
              title: `DEADLINE CRITICAL (${daysUntilDeadline}d remaining): ${app.grantTitle}`,
              description: `Application ${app.applicationNumber} closes on ${closingDateStr}. Currently in '${app.status}'. Complete narrative/budget and route to Internal QA immediately.`,
              assignedToId: app.assignedOfficerId,
              dueDate: new Date(now.getTime() + 1 * 86400000).toISOString().split('T')[0],
              priority: 'urgent'
            });
            auditResults.tasksCreatedCount++;
          }
        }
      }
    }

    // 3. SCAN CLIENTS FOR MISSING DOCUMENTS
    for (const c of cases) {
      if (c.status === 'archived') continue;
      const progress = documentService.calculateCompleteness(c.id);
      const onboardDate = new Date(c.onboardingDate || now);
      const daysSinceOnboarding = Math.floor((now.getTime() - onboardDate.getTime()) / (1000 * 60 * 60 * 24));

      if (daysSinceOnboarding >= 3 && progress.percentage < 100) {
        auditResults.documentChaseAlerts.push({
          caseId: c.id,
          clientName: c.tradingName,
          completeness: progress.percentage,
          missingCount: progress.missing,
          daysSinceOnboarding
        });
      }
    }

    // 4. SCAN FOR EXPIRING CLIENT UPLOAD LINKS (< 24 HOURS REMAINING)
    const activeTokens = documentService.getAllTokens().filter(t => !t.isRevoked);
    for (const tok of activeTokens) {
      const msLeft = new Date(tok.expiresAt).getTime() - now.getTime();
      if (msLeft > 0 && msLeft <= 24 * 3600000) {
        auditResults.expiringLinkAlerts.push({
          caseId: tok.caseId,
          clientName: tok.clientName,
          token: tok.token,
          expiresAt: tok.expiresAt,
          hoursLeft: Math.max(1, Math.ceil(msLeft / 3600000))
        });
      }
    }

    // Record audit run in logs
    const logEntry = {
      id: `audit-${Date.now()}`,
      runAt: auditResults.runAt,
      summary: `Automated scan completed: ${auditResults.casesScanned} cases, ${auditResults.applicationsScanned} applications. Identified ${auditResults.inactivityCeoEscalations.length} CEO escalations, ${auditResults.inactivityWarnings.length} inactivity warnings, and ${auditResults.deadlineAlerts.length} deadline alerts.`,
      details: auditResults
    };

    const updatedLogs = [logEntry, ...this.logs.slice(0, 49)];
    this.saveLogs(updatedLogs);

    await auditService.logAction({
      userId: 'system-automation',
      action: 'scheduled_operational_audit',
      entityType: 'automation_system',
      entityId: logEntry.id,
      details: {
        casesScanned: auditResults.casesScanned,
        ceoEscalationsCount: auditResults.inactivityCeoEscalations.length,
        deadlineAlertsCount: auditResults.deadlineAlerts.length,
        tasksCreatedCount: auditResults.tasksCreatedCount
      }
    });

    return auditResults;
  }

  /**
   * Dispatches automated Email & WhatsApp nudges via the Supabase Edge Function
   * `send-client-reminders` for missing documents and expiring upload links.
   */
  async dispatchClientReminders({ channels = ['email', 'whatsapp'] } = {}) {
    const cases = crmService.getCases();
    const tokens = documentService.getAllTokens().filter(t => !t.isRevoked && new Date(t.expiresAt) > new Date());
    const now = new Date();
    const reminders = [];

    for (const c of cases) {
      if (c.status === 'archived' || c.status === 'dormant') continue;
      const progress = documentService.calculateCompleteness(c.id);
      const caseToken = tokens.find(t => t.caseId === c.id);
      const contact = c.primaryContact || {};

      if (!contact.email && !contact.whatsapp && !contact.phone) continue;

      if (caseToken && new Date(caseToken.expiresAt).getTime() - now.getTime() <= 24 * 3600000) {
        reminders.push({
          caseId: c.id,
          clientName: c.tradingName || c.legalName,
          contactName: contact.fullName,
          email: contact.email,
          whatsappPhone: contact.whatsapp || contact.phone,
          reason: 'expiring_upload_link',
          uploadUrl: caseToken.uploadUrl,
          expiresAt: caseToken.expiresAt
        });
      } else if (progress.missing > 0) {
        reminders.push({
          caseId: c.id,
          clientName: c.tradingName || c.legalName,
          contactName: contact.fullName,
          email: contact.email,
          whatsappPhone: contact.whatsapp || contact.phone,
          reason: 'missing_documents',
          missingCount: progress.missing,
          uploadUrl: caseToken?.uploadUrl
        });
      }
    }

    let edgeResult = null;
    let mode = 'local_preview';

    if (isSupabaseConfigured && supabase && reminders.length > 0) {
      const { data, error } = await supabase.functions.invoke('send-client-reminders', {
        body: { reminders, channels }
      });
      if (!error && data?.ok) {
        edgeResult = data;
        mode = 'supabase_edge_function';
      } else {
        mode = 'edge_function_pending_deploy';
      }
    }

    const summary = {
      dispatchedAt: now.toISOString(),
      mode,
      totalQueued: reminders.length,
      sentEmailCount: edgeResult?.sentEmailCount || 0,
      sentWhatsappCount: edgeResult?.sentWhatsappCount || 0,
      reminders
    };

    const logEntry = {
      id: `rem-${Date.now()}`,
      runAt: summary.dispatchedAt,
      summary: `Client reminder dispatch (${mode}): ${summary.totalQueued} client(s) queued (${summary.sentEmailCount} emails, ${summary.sentWhatsappCount} WhatsApp sent).`,
      details: summary
    };

    this.saveLogs([logEntry, ...this.logs.slice(0, 49)]);

    await auditService.logAction({
      userId: 'system-automation',
      action: 'dispatch_client_reminders',
      entityType: 'automation_system',
      entityId: logEntry.id,
      details: { mode, totalQueued: summary.totalQueued }
    });

    return summary;
  }

  /**
   * Builds a live executive Morning Operations Brief summarizing every lapse risk
   * across cases, grant deadlines, document QA queue, overdue tasks, pending payments,
   * and stale grant links.
   */
  buildMorningDigest() {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const cases = crmService.getCases().filter(c => !['closed', 'archived', 'dormant'].includes(c.status));
    const apps = applicationService.getApplications().filter(a => !['submitted', 'awarded', 'rejected', 'closed'].includes(a.status));
    const allDocs = documentService.getAllRequirements ? documentService.getAllRequirements() : [];
    const tasks = taskService.getAllTasks ? taskService.getAllTasks() : [];
    const payments = financeService.getAllPayments ? financeService.getAllPayments() : [];
    const grants = grantService.getGrants ? grantService.getGrants() : [];

    const stalledCases = cases
      .map(c => {
        const lastTs = c.lastActivityAt ? new Date(c.lastActivityAt).getTime() : now.getTime();
        const daysQuiet = Math.floor((now.getTime() - lastTs) / 86400000);
        return {
          caseId: c.id,
          caseNumber: c.caseNumber,
          clientName: c.tradingName || c.legalName,
          daysQuiet,
          severity: daysQuiet >= 14 ? 'CEO Escalation' : 'Warning'
        };
      })
      .filter(c => c.daysQuiet >= 7)
      .sort((a, b) => b.daysQuiet - a.daysQuiet);

    const urgentDeadlines = apps
      .filter(a => Boolean(a.funderDeadline))
      .map(a => {
        const daysLeft = Math.ceil((new Date(a.funderDeadline).getTime() - now.getTime()) / 86400000);
        return {
          applicationId: a.id,
          applicationNumber: a.applicationNumber,
          clientName: a.clientName,
          grantTitle: a.grantTitle,
          deadline: a.funderDeadline,
          daysLeft
        };
      })
      .filter(a => a.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const pendingReviewDocs = allDocs
      .filter(d => d.status === 'under_review')
      .map(d => ({
        id: d.id,
        clientName: d.clientName,
        documentName: d.documentName
      }));

    const overdueTasks = tasks.filter(t => !['completed', 'cancelled'].includes(t.status) && t.dueDate && t.dueDate < todayStr);
    const pendingPayments = payments.filter(p => p.verificationStatus === 'pending_verification');

    const staleGrants = grants.filter(g => {
      const hasValidUrl = typeof g.officialSourceUrl === 'string' && g.officialSourceUrl.startsWith('https://');
      const isExpiredFixed = g.status === 'open' && !g.isRolling && g.closingDate && g.closingDate < todayStr;
      return !hasValidUrl || isExpiredFixed;
    });

    const dateLabel = now.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    const plainText = [
      `KIA-START UP CONSULT — MORNING OPERATIONS BRIEF (${dateLabel})`,
      '',
      `• Grant Deadlines (<=14d): ${urgentDeadlines.length}`,
      `• Stalled Client Cases (>=7d quiet): ${stalledCases.length}`,
      `• Client Docs Waiting QA: ${pendingReviewDocs.length}`,
      `• Overdue Staff Tasks: ${overdueTasks.length}`,
      `• Payments Pending Finance Verification: ${pendingPayments.length}`,
      `• Grant Catalogue Links/Dates to Check: ${staleGrants.length}`,
      '',
      urgentDeadlines.length > 0
        ? `DEADLINE WATCH:\n${urgentDeadlines.map(d => `- ${d.clientName} (${d.grantTitle}): ${d.daysLeft < 0 ? `${Math.abs(d.daysLeft)}d overdue` : `${d.daysLeft}d left`}, due ${d.deadline}`).join('\n')}`
        : 'DEADLINE WATCH: All active grant deadlines are safely outside 14 days.',
      '',
      stalledCases.length > 0
        ? `STALLED CASES:\n${stalledCases.map(c => `- ${c.caseNumber} ${c.clientName}: ${c.daysQuiet} days quiet (${c.severity})`).join('\n')}`
        : 'STALLED CASES: Zero stalled client files today.',
      '',
      'Open workspace: https://grantapp.kiastartupconsult.com/'
    ].join('\n');

    return {
      generatedAt: now.toISOString(),
      dateLabel,
      summary: {
        urgentDeadlinesCount: urgentDeadlines.length,
        stalledCasesCount: stalledCases.length,
        pendingReviewDocsCount: pendingReviewDocs.length,
        overdueTasksCount: overdueTasks.length,
        pendingPaymentsCount: pendingPayments.length,
        staleGrantsCount: staleGrants.length
      },
      urgentDeadlines,
      stalledCases,
      pendingReviewDocs,
      staleGrants,
      plainText
    };
  }

  /**
   * Triggers the Supabase `daily-operations-digest` Edge Function when available,
   * falling back cleanly to the live local brief summary.
   */
  async dispatchMorningDigest() {
    const localDigest = this.buildMorningDigest();
    let mode = 'local_preview';
    let deliveryStatus = 'preview_ready';

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.functions.invoke('daily-operations-digest', {
          body: { mode: 'manual_digest' }
        });
        if (!error && data?.generatedAt) {
          mode = 'supabase_edge_function';
          deliveryStatus = data.delivery?.status || 'sent';
        } else {
          mode = 'edge_function_pending_deploy';
        }
      } catch {
        mode = 'edge_function_pending_deploy';
      }
    }

    const result = {
      ...localDigest,
      mode,
      deliveryStatus
    };

    const logEntry = {
      id: `digest-${Date.now()}`,
      runAt: result.generatedAt,
      summary: `Morning Operations Brief (${mode}): ${result.summary.urgentDeadlinesCount} deadlines, ${result.summary.stalledCasesCount} stalled cases, ${result.summary.pendingReviewDocsCount} docs awaiting QA.`,
      details: result.summary
    };
    this.saveLogs([logEntry, ...this.logs.slice(0, 49)]);

    return result;
  }
}

export const automationService = new AutomationService();

