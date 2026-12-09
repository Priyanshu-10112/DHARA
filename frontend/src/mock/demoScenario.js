/**
 * Central Demo Scenario — "Indore–Ujjain Road" single-session walkthrough.
 * All domain data for the judge demo keys off this single project id.
 * No backend, no persistence beyond the session; purely in-memory atoms.
 */
import { buildAlignmentGeometry } from './alignment';
import { buildCompensationPlan, buildIndividualAwards } from './compensation';

import { CORRIDOR_ID } from './corridorId';
export const DEMO_ID = CORRIDOR_ID;
export const DEMO_ALIGNMENT_FILENAME = 'UJ__MD 2.kmz';

// Canonical demo project parameters
const DEMO_PARAMS = {
  id: DEMO_ID,
  state: 'MP',
  district: 'Indore',
  districtCode: 'IND',
  tehsil: 'Dewas',
  village: 'Ujjain Ghati',
  khasraNo: 'UJJ/127',
  khataNo: '42',
  applicantName: 'Ramesh Chand Patel',
  fatherName: 'Late Shivlal Patel',
  aadhaar: '294567891234',
  phone: '9876543219',
  email: 'ramesh.patel@example.org',
  projectName: 'Indore–Ujjain Road',
  projectType: 'Highway',
  landAreaAcres: 42.5,
  previousOwner: 'Late Shivlal Patel',
  currentStage: 'project_initiation',
  stageIndex: 0,
  scheduledArea: false,
  deposit: { required: 12.5, deposited: 0 }, // ₹ crore — pending (blocks s.19(2))
  urgency: false,
  createdThisSession: true,
  demoAnchor: true,
};

// ₹ crore the LRB must deposit to clear the s.19(2) gate (demo simulation).
export const DEMO_DEPOSIT_REQUIRED = DEMO_PARAMS.deposit.required;

/**
 * Build the canonical demo application object with deterministic alignment.
 * @returns {object} Full application record matching seeded app shape.
 */
export function buildDemoProject() {
  const now = new Date().toISOString();
  const base = { ...DEMO_PARAMS, appliedAt: now, updatedAt: now };

  // Deterministic alignment from the demo id
  const geometry = buildAlignmentGeometry(base);

  return {
    ...base,
    alignment: {
      filename: DEMO_ALIGNMENT_FILENAME,
      size: 12345,
      uploadedAt: now,
      geometry,
    },
    compliance: {},
    activity: [],
  };
}

/**
 * In-memory session atom for cross-domain references.
 * Mutated by pages during the demo walk (parcel click, objection, etc.).
 * Does NOT survive page reload — that's fine for the single-session demo.
 */
export const demoSession = {
  projectId: DEMO_ID,
  alignment: null,
  selectedParcel: null,
  compensation: null,
  awards: null,
  lastObjectionId: null,
  fieldVerificationStatus: 'pending',
};

/** Reset the session atom (useful for HMR or restart). */
export function resetDemoSession() {
  demoSession.alignment = null;
  demoSession.selectedParcel = null;
  demoSession.compensation = null;
  demoSession.awards = null;
  demoSession.lastObjectionId = null;
  demoSession.fieldVerificationStatus = 'pending';
}

/** Canonical landowner parcel shown to affected person / officer GIS. */
export const DEMO_LANDOWNER_PARCEL = {
  khasra: 'UJJ/127',
  ulpin: '29MPIND0000127',
  areaAcres: 2.34,
  village: 'Ujjain Ghati',
  district: 'Indore',
  state: 'MP',
  status: 'Pending',
  owner: 'Ramesh Chand Patel',
};

/** Store the parcel the user clicked on the demo corridor (landowner step). */
export function selectDemoParcel(props) {
  demoSession.selectedParcel = props ? { ...props } : { ...DEMO_LANDOWNER_PARCEL };
  return demoSession.selectedParcel;
}

/** Read the parcel stored from a map click (null until one is picked). */
export function getDemoSelectedParcel() {
  return demoSession.selectedParcel;
}

/** Build compensation + individual awards for the demo project (deterministic). */
export function buildDemoCompensation() {
  const demoApp = buildDemoProject();
  demoSession.compensation = buildCompensationPlan(demoApp);
  demoSession.awards = buildIndividualAwards(demoApp);
  return { compensation: demoSession.compensation, awards: demoSession.awards };
}

/** Get or build compensation (cached in session). */
export function getDemoCompensation() {
  if (!demoSession.compensation) buildDemoCompensation();
  return { compensation: demoSession.compensation, awards: demoSession.awards };
}

/** Check if an app is the demo anchor. */
export function isDemoApp(app) {
  return app?.id === DEMO_ID || app?.alignment?.filename === DEMO_ALIGNMENT_FILENAME;
}

/** Build R&R families/schemes/audits keyed to the demo project. */
export function buildDemoRnr() {
  return {
    families: [
      { id: 'RNF-D001', projectId: DEMO_ID, district: 'Indore', name: 'Ramesh Chand Patel', village: 'Ujjain Ghati', size: 4, contact: '98xxxx3219', entitlements: ['Housing', 'Employment', 'Annuity'], delivered: [], status: 'pending' },
      { id: 'RNF-D002', projectId: DEMO_ID, district: 'Indore', name: 'Sunita Devi', village: 'Ujjain Ghati', size: 3, contact: '98xxxx3220', entitlements: ['Housing', 'Annuity'], delivered: [], status: 'pending' },
      { id: 'RNF-D003', projectId: DEMO_ID, district: 'Indore', name: 'Mohan Lal', village: 'Ujjain Ghati', size: 5, contact: '98xxxx3221', entitlements: ['Housing', 'Employment', 'Scholarship'], delivered: ['Housing'], status: 'partial' },
      { id: 'RNF-D004', projectId: DEMO_ID, district: 'Indore', name: 'Geeta Bai', village: 'Ujjain Ghati', size: 2, contact: '98xxxx3222', entitlements: ['Housing', 'Annuity'], delivered: ['Housing', 'Annuity'], status: 'complete' },
      { id: 'RNF-D005', projectId: DEMO_ID, district: 'Indore', name: 'Harish Chandra', village: 'Ujjain Ghati', size: 6, contact: '98xxxx3223', entitlements: ['Housing', 'Employment', 'Annuity'], delivered: [], status: 'pending' },
    ],
    schemes: [
      { projectId: DEMO_ID, project: 'Indore–Ujjain Road', district: 'Indore', draft: 'submitted', collectorReview: 'pending', commissioner: '—', familiesCovered: 214, publishedAt: null, status: 'under_review' },
    ],
    audits: [
      { auditId: 'SR-2026-IND', projectId: DEMO_ID, project: 'Indore–Ujjain Road', auditedAt: '2026-09-01', coverage: 180, findings: 2, complaints: 3, resolvedAction: 'Action plan under monitoring', cert: 'in_progress', district: 'Indore' },
    ],
  };
}

/** Build field verification tasks keyed to the demo project. */
export function buildDemoFieldTasks() {
  return [
    { id: 'FV-IND-01', projectId: DEMO_ID, khasra: 'UJJ/127', type: 'Survey', status: 'pending', verifiedBy: null, verifiedAt: null, tech: 'GPS + GNSS, ±0.6m', photos: 0, notes: 'Awaiting field survey for ownership verification' },
    { id: 'FV-IND-02', projectId: DEMO_ID, khasra: 'UJJ/128', type: 'Measurement', status: 'pending', verifiedBy: null, verifiedAt: null, tech: 'Total Station', photos: 0, notes: 'Measurement pending' },
    { id: 'FV-IND-03', projectId: DEMO_ID, khasra: 'UJJ/129', type: 'R&R Survey', status: 'pending', verifiedBy: null, verifiedAt: null, tech: 'Tablet form', photos: 0, notes: 'Family census pending' },
  ];
}

/** Coordinates for demo parcel (for map hover/click). */
export function demoParcelCoords() {
  return { lat: 22.7196, lng: 75.8577 };
}
