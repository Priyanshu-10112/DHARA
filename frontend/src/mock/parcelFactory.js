// Deterministic demo-parcel generator.
//
// The only "real" seeded parcel block lives at Bhopal (MP). For every
// other city in the drill-down (India → State → City) we synthesize a
// block of parcels around the city centre so every selection shows
// polygons. Generation is deterministic per city — the same city always
// renders the same parcels, so the demo is stable across reloads.
import { PARCELS_GEOJSON } from './parcels';
import { DISTRICTS } from './states';
import { bindProjectTag } from './parcelProjects';
import { DEMO_ID } from './demoScenario';
import { buildAlignmentGeometry, tagAffectedParcels } from './alignment';

// FNV-1a string hash → used as the PRNG seed for a location.
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// mulberry32 PRNG — tiny, fast, deterministic from a 32-bit seed.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Synthetic grid of parcels around `center`, matching the property schema
// of the seeded Bhopal block (id, khasra, owner, areaAcres, status, ulpin,
// center) so the map sidebar/popup work unchanged.
export function generateCityParcels(center, { rows = 4, cols = 5, d = 0.006, stateCode = '', districtCode = '' } = {}) {
  const rand = mulberry32(hash(`parcel:${center[0]},${center[1]}`));
  const [baseLng, baseLat] = center;
  const startLng = baseLng - (cols * d) / 2; // centre the grid on the city
  const startLat = baseLat - (rows * d) / 2;

  const features = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c + 1;
      // Tiny seeded jitter so the grid does not look machine-stamped.
      const jx = (rand() - 0.5) * d * 0.35;
      const jy = (rand() - 0.5) * d * 0.35;
      const x0 = startLng + c * d + jx;
      const y0 = startLat + r * d + jy;
      const x1 = x0 + d;
      const y1 = y0 + d;
      const ring = [
        [x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0],
      ];
      features.push({
        type: 'Feature',
        properties: bindProjectTag({
          id: idx,
          khasra: String(100 + idx),
          owner: `Demo Owner ${idx}`,
          areaAcres: (0.6 + (idx % 5) * 0.3).toFixed(2),
          status: idx % 4 === 0 ? 'Disputed' : idx % 3 === 0 ? 'Pending' : 'Clear',
          ulpin: `29ABCD${String(idx).padStart(11, '0')}`,
          center: [(x0 + x1) / 2, (y0 + y1) / 2],
        }, stateCode, districtCode, idx % 3 === 0),
        geometry: { type: 'Polygon', coordinates: [ring] },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

// Parcel dataset for a drill-down location.
//  - MP / Bhopal  → the original seeded block (real demo data).
//  - MP / Indore   → demo corridor parcels for the Indore–Ujjain Road project.
//  - anything else → generated demo parcels around the district centre.
export function getParcelsForLocation(stateCode, districtCode) {
  if (stateCode === 'MP' && districtCode === 'BPL') {
    return PARCELS_GEOJSON;
  }
  const district = DISTRICTS.find((d) => d.state === stateCode && d.code === districtCode);
  if (!district) return { type: 'FeatureCollection', features: [] };
  const fc = generateCityParcels(district.center, { stateCode, districtCode });

  // Enrich every feature with human-readable location props so the MapView
  // detail sidebar/popup shows the right village + district (the original code
  // hardcoded "Bhopal" for every parcel).
  const locationDefaults =
    stateCode === 'MP' && districtCode === 'IND'
      ? { village: 'Ujjain Ghati', district: 'Indore', state: 'MP' }
      : { village: `${district.name} Block`, district: district.name, state: String(district.state).toUpperCase() };
  for (const f of fc.features) {
    const p = f.properties;
    p.village = p.village || locationDefaults.village;
    p.district = p.district || locationDefaults.district;
    p.state = p.state || locationDefaults.state;
  }

  // For the Indore demo block, tag parcels that actually lie along the
  // "Indore–Ujjain Road" seeded corridor so they render as acquisition-
  // affected (saffron) — a supplement to the every-3rd heuristic.
  if (stateCode === 'MP' && districtCode === 'IND') {
    const corridor = buildAlignmentGeometry({
      id: DEMO_ID,
      state: 'MP',
      districtCode: 'IND',
      landAreaAcres: 42.5,
      projectName: 'Indore–Ujjain Road',
    });
    tagAffectedParcels(fc.features, corridor, DEMO_ID, 'Indore–Ujjain Road', 0.005);
  }

  return fc;
}