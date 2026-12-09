// Maps drill-down districts to active acquisition projects, so parcel data
// can be tagged "within acquisition project" for the demo map.
//
// Keyed by `stateCode:districtCode` matching the DISTRICTS list in states.js.
import { DEMO_ID } from './demoScenario';
import { getAllLiveApps } from '../services/applicationService';
// Deterministic public reference (ULPIN-like) derived from an application id.
// Matches what the Parcel Map shows — lets a landowner search by it.
export function ulpinForApp(app) {
  const digits = app.id.replace(/[^a-z0-9]/gi, '').slice(-10);
  return digits.toUpperCase();
}

export const DISTRICT_PROJECT = {
  'MP:BPL': { id: 'proj-a1b2c3d4e5f6', name: 'NH-46 Bhopal-Hoshangabad Widening' },
  // Indore hosts the single-session demo project — Indore–Ujjain Road.
  'MP:IND': { id: DEMO_ID, name: 'Indore–Ujjain Road' },
  'MP:JBP': { id: 'proj-c3d4e5f6a1b2', name: 'Narmada Irrigation Canal' },
  'KA:BLR': { id: 'proj-d4e5f6a1b2c3', name: 'Bengaluru Industrial Corridor' },
  'MH:PUN': { id: 'proj-e5f6a1b2c3d4', name: 'Pune Solar Park Phase 2' },
  'RJ:JAI': { id: 'proj-f6a1b2c3d4e5', name: 'Jaipur-Delhi High Speed Rail' },
};

export function projectForDistrict(stateCode, districtCode) {
  return DISTRICT_PROJECT[`${stateCode}:${districtCode}`] || null;
}

/**
 * Acquisition + freeze status for a project, derived from its stage.
 *  - Proposed      stage < 3 (before preliminary notification s.11)
 *  - Under Process stage 3..9 (notified / in acquisition)
 *  - Acquired      possession handover acknowledged
 * freeze: true once the preliminary notification (s.11(4)) applies (stage >= 3).
 * Reads the LIVE in-session store so the demo project (which is not in the
 * static seed) reflects the stage officers already advanced it to.
 */
export function projectStatus(projectId, apps = getAllLiveApps()) {
  const app = apps.find((a) => a.id === projectId);
  if (!app) return { status: 'Proposed', freeze: false };
  if (app.currentStage === 'rejected') return { status: 'Rejected', freeze: false, stageIndex: app.stageIndex };
  const s = app.stageIndex;
  return {
    status: app.closedAt ? 'Acquired' : s >= 3 ? 'Under Process' : 'Proposed',
    freeze: s >= 3,
    stageIndex: s,
  };
}

// Reverse lookup — project id → "state code" + "district code" so the
// Track page can deep-link to /map?state=…&city=…  ('' when unknown).
export function districtForProject(projectId) {
  const entry = Object.entries(DISTRICT_PROJECT).find(([, p]) => p.id === projectId);
  if (!entry) return { state: '', city: '' };
  const [state, city] = entry[0].split(':');
  return { state, city };
}

// Borrowed from parcelFactory — keeps the deterministic style consistent.
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Tag parcel properties with project info when the parcel's district hosts one.
 * @param {object} props parcel feature properties
 * @param {string} stateCode district state code
 * @param {string} districtCode district code
 * @param {number} index parcel grid index (for deterministic selection)
 */
export function bindProjectTag(props, stateCode, districtCode, selected) {
  if (selected) {
    const proj = projectForDistrict(stateCode, districtCode);
    if (proj) {
      props.projectId = proj.id;
      props.projectName = proj.name;
    }
  }
  return props;
}

/**
 * Deterministic "is this parcel inside the acquisition sweep?" test.
 * Uses the parcel hash so the same parcel is always in/out across reloads.
 */
export function parcelInProject(stateCode, districtCode, khasra) {
  if (!projectForDistrict(stateCode, districtCode)) return false;
  return fnv1a(`${stateCode}:${districtCode}:${khasra}`) % 3 === 0;
}