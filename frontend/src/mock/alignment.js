// Sample corridor generator used only by the built-in demonstration project.
import { DISTRICTS } from './states';
import { dataSeedId } from './corridorId';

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
  const seed = fnv1a(String(dataSeedId(app.id)));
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
  const coords = feature?.geometry?.type === 'MultiLineString' ? feature.geometry.coordinates.flat() : feature?.geometry?.coordinates ?? [];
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
  if (corridor?.geometry?.type === 'MultiLineString') {
    for (const line of corridor.geometry.coordinates) tagAffectedParcels(features,{geometry:{type:'LineString',coordinates:line}},projectId,projectName,widthDeg);
    return;
  }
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
