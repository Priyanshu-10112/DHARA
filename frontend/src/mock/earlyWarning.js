import { officeLabels } from '../services/workflow';
/**
 * v5 — Early Warning & Delay Alerts (Part D)
 *
 * Rule-based operational warnings computed from LIVE workflow data — NOT an ML
 * probability score (SIH26017 is the separate predictive-delay PS).
 *
 * Status taxonomy (v5):
 *   On Track         — within SLA, no unresolved prerequisite
 *   Attention        — approaching SLA deadline and/or unresolved prerequisite
 *   Likely Delay     — >75% of SLA elapsed, likely to breach
 *   Overdue          — SLA breached → auto-escalates up the configured hierarchy
 *
 * Rules are encoded here as pure functions over (app, stage, compliance-gates)
 * so every dashboard and the control-room page derive the SAME status.
 */
import { MOCK_STAGES } from './stages';
import { pendingGateForAdvance } from './complianceGates';
import { isDemoApp } from './demoScenario';

/** Status metadata: rank drives sorting; color feeds the badge/meter theme. */
export const EW_STATUS = {
  on_track:     { key: 'on_track',     label: 'On Track',          color: 'green',  rank: 0 },
  attention:    { key: 'attention',    label: 'Attention Required', color: 'amber',  rank: 1 },
  likely_delay: { key: 'likely_delay', label: 'Likely Delay',       color: 'orange', rank: 2 },
  overdue:      { key: 'overdue',      label: 'Overdue',            color: 'red',    rank: 3 },
};

/** Display order for filters / KPIs. */
export const EW_ORDER = ['on_track', 'attention', 'likely_delay', 'overdue'];

/** v5 auto-escalation hierarchy. */
export const ESCALATION_HIERARCHY = [
  { level: 0, owner: 'LAO / Field Officer',  role: 'lao',     label: 'Case Officer' },
  { level: 1, owner: 'District Collector',   role: 'district',label: 'District' },
  { level: 2, owner: 'State Government',     role: 'state',   label: 'State' },
  { level: 3, owner: 'Central Ministry',     role: 'central', label: 'National' },
];

/** Colour → Tailwind badge classes (status pill). */
export const EW_BADGE = {
  on_track:     'bg-green/10 text-green',
  attention:    'bg-amber-100 text-amber-700',
  likely_delay: 'bg-orange-100 text-orange-700',
  overdue:      'bg-red-500/10 text-red-600',
};

/** Colour → SLA meter bar. */
export const EW_METER = {
  on_track:     'bg-green',
  attention:    'bg-amber-500',
  likely_delay: 'bg-orange-500',
  overdue:      'bg-red-500',
};

/**
 * Compute the Early Warning status for a single application.
 * @param {object} app  an application record (with stageIndex, updatedAt, compliance)
 * @param {Date}   now  reference time (defaults to now)
 * @returns {{status, label, color, rank, reasons, elapsedDays, slaDays, daysLeft,
 *            owner, stageLabel, escalationLevel, escalatedTo}}
 */
export function computeEarlyWarning(app, now = new Date()) {
  const stage = MOCK_STAGES[app.stageIndex] || {};
  const slaHours = stage.deadlineHours || 0;
  const updatedAt = new Date(app.stageEnteredAt || app.updatedAt).getTime();
  const elapsedHours = Math.max(0, (now.getTime() - updatedAt) / 3.6e6);
  const elapsedDays = +(elapsedHours / 24).toFixed(1);
  const slaDays = slaHours > 0 ? +(slaHours / 24).toFixed(1) : null;
  const daysLeft = slaHours > 0 ? Math.max(0, +((slaHours - elapsedHours) / 24).toFixed(1)) : null;

  const reasons = [];
  const pendingGate = pendingGateForAdvance(app);
  let status = 'on_track';
  let escalationLevel = 0;

  if (slaHours > 0 && !app.closedAt && app.currentStage !== 'rejected') {
    if (elapsedHours > slaHours) {
      status = 'overdue';
      const overDays = Math.ceil((elapsedHours - slaHours) / 24);
      // Escalate by severity of the breach: LAO → District → State → National
      escalationLevel = overDays > 15 ? 3 : overDays > 7 ? 2 : 1;
      reasons.push(
        `SLA breached by ${overDays} day${overDays > 1 ? 's' : ''} at "${stage.label}"`
      );
    } else if (elapsedHours > 0.75 * slaHours) {
      status = 'likely_delay';
      reasons.push(
        `Near SLA deadline — ~${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining at "${stage.label}"`
      );
    } else if (elapsedHours > 0.5 * slaHours) {
      status = 'attention';
      reasons.push(
        `Approaching SLA deadline — ${daysLeft} day${daysLeft === 1 ? '' : 's'} left at "${stage.label}"`
      );
    }
  }

  // v5 PDF example: unresolved prerequisite (e.g. ownership verification pending)
  // while a milestone approaches → "Attention Required".
  if (pendingGate && !app.closedAt && app.currentStage !== 'rejected') {
    if (status === 'on_track') {
      // Demo anchor: unresolved s.19(2) deposit gate at declaration stage (s.19)
      // is flagged as LIKELY DELAY (not just Attention) because it blocks
      // publication of the s.19 Declaration — a hard prerequisite for proceeding.
      if (isDemoApp(app) && app.stageIndex >= 4) {
        status = 'likely_delay';
        escalationLevel = 1;
        reasons.push(`[${pendingGate.section}] blocks Declaration — deposit not cleared → LIKELY DELAY`);
      } else {
        status = 'attention';
        escalationLevel = 0;
        reasons.push(`Unresolved prerequisite: ${pendingGate.title} (${pendingGate.section})`);
      }
    }
    reasons.push(`Unresolved prerequisite: ${pendingGate.title} (${pendingGate.section})`);
  }

  const meta = EW_STATUS[status];
  return {
    ...meta,
    status,
    reasons,
    elapsedDays,
    slaDays,
    daysLeft,
    owner: officeLabels[stage.responsibleRole] || stage.owner || '—',
    stageLabel: stage.label || '—',
    escalationLevel,
    escalatedTo: status === 'overdue' ? ESCALATION_HIERARCHY[escalationLevel]?.owner : null,
  };
}

/** Compute Early Warning for a list of applications. */
export function computeRows(apps, now) {
  return apps.map((app) => ({ app, ew: computeEarlyWarning(app, now) }));
}

/** Counts by status for KPI cards. */
export function summarize(apps, now) {
  const counts = { on_track: 0, attention: 0, likely_delay: 0, overdue: 0 };
  for (const app of apps) counts[computeEarlyWarning(app, now).status] += 1;
  return counts;
}
