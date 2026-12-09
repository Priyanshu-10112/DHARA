// Dynamic activity-log seeding for acquisition projects.
//
// Instead of a hand-typed, hardcoded history, every application gets a
// deterministic event timeline built from its own stage journey. Each
// stage in mock/stages.js contributes one event (with its owner as the
// acting party), and the timestamps are spread evenly between appliedAt
// and updatedAt so the log looks like a real trail.
import { MOCK_STAGES } from './stages';

// One-line action template per stage key — "what happened at this stage".
const STAGE_ACTIONS = {
  project_initiation: 'Acquisition proposal submitted with DPR, scope and budget',
  land_identification: 'Land parcels identified; GIS mapping and cadastral survey completed',
  sia_public_hearing: 'Social Impact Assessment published; public hearing conducted',
  statutory_notifications: 'Preliminary notification issued under Section 11; gazette published',
  objections_hearing: 'Objections received; hearing conducted and recommendation recorded',
  declaration_measurement: 'Declaration issued under Section 19; land measured and marked',
  enquiry_valuation: 'Claims processed; enquiry held; market value determined',
  award_compensation: 'Land Acquisition Award and R&R Award declared',
  payment: 'Compensation and R&R entitlements disbursed; receipts generated',
  rr_implementation: 'Resettlement and rehabilitation benefits delivered',
  possession_execution: 'Case entered the possession and handover stage',
};

const STAGE_ACTOR_OVERRIDES = {
  project_initiation: { actor: 'PIA Portal', role: 'PIA' },
  land_identification: { actor: 'Survey Team', role: 'Field Surveyor' },
  sia_public_hearing: { actor: 'SIA Expert Group', role: 'SIA' },
  statutory_notifications: { actor: 'Collector Office', role: 'Collector' },
  objections_hearing: { actor: 'LAO', role: 'Land Acquisition Officer' },
  declaration_measurement: { actor: 'LAO', role: 'Land Acquisition Officer' },
  enquiry_valuation: { actor: 'FVO', role: 'Field Verification Officer' },
  award_compensation: { actor: 'Collector', role: 'District Collector' },
  payment: { actor: 'Finance Authority', role: 'Treasury' },
  rr_implementation: { actor: 'R&R Authority', role: 'Rehabilitation & Resettlement' },
  possession_execution: { actor: 'PIA', role: 'Project Implementing Agency' },
};

function buildStageEvents(app) {
  const start = new Date(app.appliedAt).getTime();
  const end = new Date(app.updatedAt).getTime();
  // Guard against invalid/missing dates — default to flat spacing.
  const span = Number.isFinite(end - start) && end - start > 0 ? end - start : 24 * 3600 * 1000;

  return MOCK_STAGES.slice(0, app.stageIndex + 1).map((stage, i) => {
    const ts = start + Math.round((span * i) / Math.max(1, app.stageIndex));
    const { actor, role } = STAGE_ACTOR_OVERRIDES[stage.key] || { actor: stage.owner, role: stage.owner };
    return {
      time: new Date(ts).toISOString(),
      actor,
      role,
      stage: stage.label,
      action: STAGE_ACTIONS[stage.key] || stage.description,
    };
  });
}

/**
 * Deterministic activity trail for an application.
 * @param {{appliedAt:string, updatedAt:string, stageIndex:number, applicantName:string}} app
 * @returns {Array<{time:string, actor:string, role:string, stage:string, action:string}>}
 */
export function buildActivity(app) {
  const trail = [
    {
      time: app.appliedAt,
      actor: app.submittedBy || app.applicantName || 'PIA',
      role: app.submittedBy ? 'PIA / LRB' : 'Applicant',
      stage: 'Submission',
      action: 'Acquisition proposal filed with project documents',
    },
    ...buildStageEvents(app),
  ];
  return trail;
}

/**
 * Append an event to an application's live activity trail.
 * Mutates `app.activity` in place (service layer owns the object).
 */
export function pushActivity(app, { actor, role = '', action, publicMilestone = false }) {
  if (!app.activity) app.activity = [];
  app.activity.push({
    time: new Date().toISOString(),
    actor,
    role,
    stage: 'Manual update',
    publicMilestone,
    action,
  });
}