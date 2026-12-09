import { dataSeedId } from './corridorId';

// Compensation & R&R estimation per LARR Act 2013.
//
// Model: market value (circle rate per project type) + s.30 solatium (100%)
// + s.31(2)(c) 12% annual interest. R&R rows follow the Third/Fourth Schedules.
// All numbers are deterministic functions of the application, not random.

// Circle-rate basis per project type (₹/acre, mock). Formation is seeded so
// numbers look plausible for the demo without a real valuation module.
const CIRCLE_RATE_PER_TYPE = {
  Highway:    7500000,   // ₹75 L/acre
  Railway:    6800000,
  Irrigation: 4200000,
  Industrial: 5200000,
  Renewable:  4800000,
};

export function pickRate(type) {
  return CIRCLE_RATE_PER_TYPE[type] || 5000000;
}

/**
 * Deterministic compensation breakdown for an application.
 * @returns {{ components:Array<{name,basis,amount,note}>, gross, solatium, interest,
 *             marketValue, structureValue, rnr:Array<{title,amt,status,status_style,when}>,
 *             stage }}
 */
export function buildCompensationPlan(app) {
  const stage = app.stageIndex;
  const acres = app.landAreaAcres || 1;
  const rate = pickRate(app.projectType);

  const marketValue = Math.round(acres * rate);
  const structureValue = Math.round(marketValue * 0.08);           // 8% imputed structures
  const solatium = Math.round((marketValue + structureValue) * 1.0); // s.30 — 100%
  const interest = Math.round(marketValue * 0.12 * 0.75);          // s.31(2) — 12%/yr, 9-mo avg
  const grossTotal = marketValue + structureValue + solatium + interest;

  const inr = (n) => '₹' + n.toLocaleString('en-IN');

  const mk = (title, amt, when, status) => ({
    title,
    amt: inr(amt),
    amountRaw: amt,
    when,
    status,
  });

  // Entitlement status derived from stage: award (7) → 'approved',
  // payment (8) onwards → 'disbursed', before → 'due'.
  const RNR_ROWS = [
    mk('Replacement house / self-bled unit', 1600000, 'Within 1 year of award', rnrStatus(stage, 7)),
    mk('Resettlement allowance (cash)',        500000, 'Before possession',      rnrStatus(stage, 8)),
    mk('Subsistence allowance (₹3k/mo × 12)',  36000,  'Monthly till 1 yr',      rnrStatus(stage, 8)),
    mk('Job / annuity option (land-for-labourless families)', 0, 'At disbursal', rnrStatus(stage, 9)),
    mk('Transport & cattle-shed costs',         75000,  'At possession',         rnrStatus(stage, 10)),
  ];

  return {
    marketValue,
    structureValue,
    solatium,
    interest,
    grossTotal,
    components: [
      { name: 'Market Value (land)',        basis: `${acres} acres × ${pickRate(app.projectType).toLocaleString('en-IN')}/acre`, amount: inr(marketValue), note: 's.26 market value' },
      { name: 'Structure / improvements',   basis: '8% of market value (imputed)', amount: inr(structureValue), note: 's.29' },
      { name: 'Solatium',                   basis: '100% of total value', amount: inr(solatium), note: 's.30 (LARR Act)' },
      { name: 'Interest on compensation',   basis: '12% p.a. (9-month avg holding)', amount: inr(interest), note: 's.31(2)' },
    ],
    rnr: RNR_ROWS,
    stage,
  };
}

function rnrStatus(stage, dueAt) {
  if (stage >= dueAt + 1) return 'disbursed';
  if (stage >= dueAt) return 'approved';
  return 'due';
}

export const RNR_STATUS_STYLE = {
  due:      'bg-slate-100 text-slate-500',
  approved: 'bg-amber-50 text-amber-700',
  disbursed:'bg-green-100 text-green-700',
};

// ── s.37(3) Public Disclosure ─────────────────────────────────────────────
// The Act (s.37(3)) mandates that compensation awarded to each affected
// individual be publicly displayed. We derive a deterministic per-owner
// schedule from the application so the exact figures are stable across
// renders (mock data, no randomness).
function _hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// Representative affected owners (mock). Split endpoints sum to 1.0 of the
// project's land area so individual awards reconcile against the gross total.
const INDIVIDUAL_SPLITS = [0.30, 0.22, 0.18, 0.14, 0.10, 0.06];
const OWNER_NAMES = [
  'Ram Prasad Yadav', 'Sunita Devi', 'Mohan Lal',
  'Kavita Bai', 'Harish Chandra', 'Geeta Sharma',
];

/**
 * Deterministic per-owner compensation schedule for s.37(3) public display.
 * @returns {Array<{owner,khasra,village,ulpin,areaAcres,marketValue,
 *                  solatium,interest,gross,awarded}>}
 */
export function buildIndividualAwards(app) {
  const acres = app.landAreaAcres || 1;
  const rate = pickRate(app.projectType);
  return INDIVIDUAL_SPLITS.map((sp, i) => {
    const area = +(acres * sp).toFixed(2);
    const marketValue = Math.round(area * rate);
    const structure = Math.round(marketValue * 0.08);            // s.29
    const solatium = Math.round((marketValue + structure) * 1.0); // s.30
    const interest = Math.round(marketValue * 0.12 * 0.75);      // s.31(2)
    const h = _hash(`${dataSeedId(app.id)}:owner:${i}`);
    const khasra = 100 + (h % 900);
    const rawId = dataSeedId(app.id).replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase();
    return {
      owner: OWNER_NAMES[i % OWNER_NAMES.length],
      khasra: String(khasra),
      village: app.village || 'Village',
      ulpin: `29${rawId}${i}${(h % 10)}`,
      areaAcres: area,
      marketValue,
      solatium,
      interest,
      gross: marketValue + structure + solatium + interest,
      awarded: app.stageIndex >= 7, // award declared at/after stage 7 (s.23)
    };
  });
}
