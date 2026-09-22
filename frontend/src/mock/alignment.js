// Deterministic road-corridor alignment generator for the KMZ demo flow.
//
// The uploaded KMZ/KML file is only a *trigger* — its actual contents are never
// parsed. The alignment geometry is generated deterministically from the
// application id so the same project always renders the same road, making it
// safe across reloads without any external API.
//
// Uses the same FNV-1a / mulberry32 PRNG pattern as parcelFactory.js so the
// codebase stays stylistically consistent.

import { STATES, DISTRICTS } from './states';

// ── PRNG (copied from parcelFactory for independence) ───────────────────────
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Geometry helpers ────────────────────────────────────────────────────────

/** Euclidean distance (degrees — good enough for short corridors). */
function dist(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return Math.sqrt(dx * dx + dy * dy);
}

/** Perpendicular distance from point p to the infinite line through a→b. */
function pointLineDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lenSq));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}

// ── Public API ──────────────────────────────────────────────────────────────

/**
 * Build a deterministic LineString corridor for an application.
 * @param {{ id:string, state?:string, districtCode?:string, landAreaAcres?:number, projectName?:string }} app
 * @returns {{ type:'Feature', properties:{projectId:string, projectName:string}, geometry:{type:'LineString', coordinates:number[][]} }}
 */
export function buildAlignmentGeometry(app) {
  const seed = fnv1a(String(app.id));
  const rand = mulberry32(seed);

  // Resolve district centre as the corridor anchor.
  const district = DISTRICTS.find(
    (d) => d.state === app.state && d.code === app.districtCode,
  );
  const centre = district?.center ?? [77.2, 23.2]; // fallback: central India

  const acres = Number(app.landAreaAcres) || 1;

  // ── Road shape ──────────────────────────────────────────────────────────
  // Bearing is seeded so each project gets a unique, repeatable orientation.
  const bearing = rand() * Math.PI * 2;

  // Length scales with the declared land area: short projects get a short road,
  // long projects a dramatic corridor.  Capped so it stays on-map.
  const totalLen = Math.min(0.015 + acres * 0.00012, 0.08); // degrees

  const NUM_VERTICES = 6 + Math.floor(rand() * 3); // 6–8
  const halfLen = totalLen / 2;

  // Jitter each vertex around the main axis to add realistic curvature.
  const axisX = Math.cos(bearing);
  const axisY = Math.sin(bearing);
  const perpX = -axisY; // perpendicular to the road axis
  const perpY = axisX;

  const coords = [];
  for (let i = 0; i < NUM_VERTICES; i++) {
    const t = (i / (NUM_VERTICES - 1)) * 2 - 1; // -1 … +1
    const along = t * halfLen;
    // Smoothed Jitter: increases towards the centre, tapers at the ends.
    const taper = 1 - t * t;
    const jitter = (rand() - 0.5) * totalLen * 0.18 * taper;
    coords.push([
      +(centre[0] + axisX * along + perpX * jitter).toFixed(6),
      +(centre[1] + axisY * along + perpY * jitter).toFixed(6),
    ]);
  }

  return {
    type: 'Feature',
    properties: {
      projectId: app.id,
      projectName: app.projectName || 'Road Project',
    },
    geometry: { type: 'LineString', coordinates: coords },
  };
}

/**
 * Compute a bounding box for a LineString feature.
 * @param {{ geometry: { coordinates: number[][] } }} feature
 * @returns {number[][]}  [[minLng,minLat],[maxLng,maxLat]]
 */
export function alignmentBounds(feature) {
  const coords = feature?.geometry?.coordinates ?? [];
  if (coords.length === 0) return null;
  let minLng = Infinity, minLat = Infinity;
  let maxLng = -Infinity, maxLat = -Infinity;
  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return [[minLng, minLat], [maxLng, maxLat]];
}

/**
 * Tag parcel features that lie under / close to the corridor line with the
 * matching projectId/projectName so the map can visually highlight them.
 * Mutates each affected feature's `properties` in-place.
 *
 * @param {Array<Feature>} features  parcel features from getParcelsForLocation
 * @param {Feature}        corridor  alignment LineString Feature
 * @param {string}         projectId
 * @param {string}         projectName
 * @param {number}         [widthDeg=0.004]  half-width of the corridor sweep in degrees
 */
export function tagAffectedParcels(
  features,
  corridor,
  projectId,
  projectName,
  widthDeg = 0.004,
) {
  const segs = corridor?.geometry?.coordinates ?? [];
  if (segs.length < 2) return;

  for (const feat of features) {
    const center = feat.properties?.center;
    if (!center) continue;

    // Quick bounding-box reject: is the point within a wide box around the corridor?
    const b = alignmentBounds(corridor);
    if (
      center[0] < b[0][0] - widthDeg ||
      center[0] > b[1][0] + widthDeg ||
      center[1] < b[0][1] - widthDeg ||
      center[1] > b[1][1] + widthDeg
    ) continue;

    // Check perpendicular distance to each line segment.
    for (let i = 0; i < segs.length - 1; i++) {
      if (pointLineDist(center, segs[i], segs[i + 1]) <= widthDeg) {
        feat.properties.projectId = projectId;
        feat.properties.projectName = projectName;
        break;
      }
    }
  }
}

// ── KMZ preset auto-fill ─────────────────────────────────────────────────────

const VILLAGE_NAMES = [
  'Khandwa', 'Mandla', 'Sehore', 'Vidisha', 'Raisen', 'Narsinghpur',
  'Hoshangabad', 'Betul', 'Harda', 'Dewas', 'Ujjain', 'Rajgarh',
  'Shajapur', 'Dhar', 'Jhabua', 'Barwani', 'Khargone', 'Burhanpur',
  'Khandwa', 'Harda', 'Chhindwara', 'Narmadapuram', 'Pipariya',
];

const TEHSIL_NAMES = [
  'Bhopal', 'Sehore', 'Vidisha', 'Raisen', 'Mandla', 'Narsinghpur',
  'Hoshangabad', 'Betul', 'Harda', 'Dewas', 'Ujjain', 'Shajapur',
];

const APPLICANT_NAMES = [
  'Arjun Mehta', 'Priya Sharma', 'Vikram Patel', 'Sunita Devi',
  'Rajesh Kumar', 'Anita Verma', 'Suresh Singh', 'Meena Gupta',
];

const PIA_NAMES = [
  'NHAI — National Highways Authority of India',
  'MP Rajya Setu Nigam Ltd.',
  'Central Public Works Department (CPWD)',
  'NHIDCL',
];

/**
 * Generate a realistic preset form from a KMZ/KML file.
 * The preset is seeded from the filename so uploading the same file twice
 * always produces the same result, but different files produce varied data.
 *
 * @param {{ name: string, size: number }} file
 * @returns {{ [key: string]: string|number }}
 */
export function generatePresetFromKMZ(file) {
  const seed = fnv1a(file.name.toLowerCase());
  const rand = mulberry32(seed);

  const pick = (arr) => arr[Math.floor(rand() * arr.length)];

  // Resolve a district in Madhya Pradesh
  const mpDistricts = DISTRICTS.filter((d) => d.state === 'MP');
  const district = pick(mpDistricts);

  // Capitalize project type for CIRCLE_RATE_PER_TYPE keys
  const types = ['highway', 'railway', 'irrigation', 'industrial'];
  const projectType = pick(types);

  // Derive a clean project name from the filename
  const baseName = file.name
    .replace(/\.(kmz|kml)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  const projectName = baseName.charAt(0).toUpperCase() + baseName.slice(1);

  // Area derived from file size (larger file → more land, loosely)
  const areaAcres = Math.round((file.size / 1024 / 8) * (0.8 + rand() * 0.6) * 10) / 10;

  return {
    // Project
    projectName: projectName || 'Highway Corridor',
    projectType,
    purpose: `${projectType.charAt(0).toUpperCase() + projectType.slice(1)} construction and widening — national infrastructure initiative`,
    estimatedCost: String(Math.round(areaAcres * (400 + rand() * 300)) * 1000), // ₹/acre
    // Land
    state: 'MP',
    district: district.code,
    tehsil: pick(TEHSIL_NAMES),
    village: pick(VILLAGE_NAMES),
    khasraNo: `${Math.floor(100 + rand() * 400)}/${Math.floor(1 + rand() * 15)}`,
    areaAcres: String(areaAcres),
    // PIA
    piaName: pick(PIA_NAMES),
    piaContact: `+91 ${7000000000 + Math.floor(rand() * 999999999)}`,
    piaEmail: `project.${Math.floor(1000 + rand() * 9000)}@nhai.gov.in`,
    siaConducted: rand() > 0.2 ? 'yes' : 'no',
    publicHearingDate: '',
  };
}
