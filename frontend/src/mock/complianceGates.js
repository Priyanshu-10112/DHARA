// LARR Act Compliance Gates — s.19(2), s.38, s.41(3), s.40
//
// Each gate is tied to a stage. While the application is AT that stage,
// the gate must be satisfied before the stage may be advanced.

/** ₹ deposit status for an application (₹ values in crores). */
export function depositStatus(app) {
  if (!app?.deposit) return 'cleared';
  const { required, deposited } = app.deposit;
  if (deposited >= required) return 'cleared';
  if (deposited > 0) return 'partial';
  return 'pending';
}

export function depositCleared(app) {
  return depositStatus(app) === 'cleared';
}

/** True when the s.40 urgency path applies (critical infrastructure expedite). */
export function isUrgency(app) {
  return !!app?.urgency;
}

export const GATE_DEFS = [
  {
    key: 's19_2',
    section: 's.19(2)',
    title: 'Declaration Publication',
    stageIndex: 5,   // declaration_measurement
    applies: () => true,
    // The declaration is linked to publication of the R&R summary AND the
    // deposit by the Requiring Body of the acquisition cost (v4 spec).
    dependsOn: 'deposit',
    checklist: [
      'R&R scheme approved & published (s.17(2))',
      'Gazette notification published',
      'Notice published in 2 local newspapers',
      'LRB has deposited the acquisition cost',
    ],
    reference: 'Gazette GN-7/2026',
  },
  {
    key: 's38',
    section: 's.38',
    title: 'Possession After Compensation',
    stageIndex: 10,   // possession_execution
    applies: () => true,
    checklist: [
      'Final compensation award issued',
      'Full amount deposited with Treasury',
      'Balance consideration paid to affected persons',
    ],
    reference: 'PayOrder/PO-1182',
  },
  {
    key: 's41_3',
    section: 's.41(3)',
    title: 'Scheduled Area Consultation',
    stageIndex: 2,   // sia_public_hearing
    applies: (app) => !!app.scheduledArea,
    checklist: [
      'Gram Sabha / Panchayat consulted',
      'Prior recommendation obtained under PESA',
      'Fifth Schedule compliance recorded',
    ],
    reference: 'PESA/PanchayatMinutes/2026',
  },
];

/**
 * Deterministic compliance status for an application.
 * A gate is "cleared" if the application is already past that gate's stage.
 * The s.19(2) gate additionally requires the LRB deposit to be cleared —
 * the declaration cannot be finalized before the Requiring Body deposits
 * the acquisition cost (v4 Part B).
 * Otherwise it is pending (awaiting officer action while AT that stage).
 */
function gateCleared(app, g) {
  if (app.stageIndex <= g.stageIndex) return false; // not yet reached/past
  if (g.dependsOn === 'deposit') return depositCleared(app);
  return true;
}

export function seedCompliance(app) {
  const out = {};
  for (const g of GATE_DEFS) {
    if (!g.applies(app)) continue;
    const cleared = gateCleared(app, g);
    out[g.key] = {
      status: cleared ? 'cleared' : 'pending',
      clearedAt: cleared ? app.updatedAt : null,
      reference: g.reference,
      satisfiedBy: null,
    };
  }
  return out;
}

/**
 * Returns the first gate that blocks advancing from the current stage.
 * A gate blocks advancement when:
 *  1. It applies to this application
 *  2. It is linked to the current stage (stageIndex === app.stageIndex)
 *  3. Its status is still "pending"
 *
 * Returns null if no gate blocks advancement.
 */
export function pendingGateForAdvance(app) {
  if (!app.compliance) return null;
  for (const g of GATE_DEFS) {
    if (!g.applies(app)) continue;
    if (g.stageIndex !== app.stageIndex) continue;
    if (app.compliance[g.key]?.status === 'pending') return g;
  }
  return null;
}

/**
 * True if the application has any gate that is still pending and applies.
 */
export function hasPendingGates(app) {
  if (!app.compliance) return false;
  return GATE_DEFS.some(
    (g) => g.applies(app) && app.compliance[g.key]?.status === 'pending'
  );
}