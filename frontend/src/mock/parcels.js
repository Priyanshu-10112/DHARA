// Seeded cadastral parcels (GeoJSON FeatureCollection) for the demo GIS view.
// Coordinates are a synthetic rural block (~Bhopal district area, India).
// Each parcel carries khasra/khatauni + ULPIN metadata to plot on the map.

// Acquisition-project linkage (NH-46 crosses the seeded Bhopal block).
import { projectForDistrict } from './parcelProjects';

const baseLat = 23.2100;
const baseLng = 77.4300;
const d = 0.006; // parcel size ~ roughly 60m

// Build a simple grid of parcel polygons
const parcels = [];
const rows = 4;
const cols = 5;
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const idx = r * cols + c + 1;
    const x0 = baseLng + c * d;
    const y0 = baseLat + r * d;
    const x1 = x0 + d;
    const y1 = y0 + d;
    parcels.push({
      id: idx,
      khasra: String(100 + idx),
      owner: `Owner ${idx}`,
      areaAcres: (0.6 + (idx % 5) * 0.3).toFixed(2),
      status: idx % 4 === 0 ? 'Disputed' : idx % 3 === 0 ? 'Pending' : 'Clear',
      ...(idx % 3 === 0
        ? { projectId: projectForDistrict('MP', 'BPL').id, projectName: projectForDistrict('MP', 'BPL').name }
        : {}),
      geometry: [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
        [x0, y0],
      ],
    });
  }
}

export const PARCELS = parcels;

// Polygon centroid — used by the map's HTML khasra-number markers.
// These are axis-aligned rectangles, so the center is simply the
// midpoint of the coordinate array's extremes.
function polygonCenter(coords) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of coords) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return [(minX + maxX) / 2, (minY + maxY) / 2];
}

// GeoJSON FeatureCollection for mapbox-gl / maplibre
export const PARCELS_GEOJSON = {
  type: 'FeatureCollection',
  features: parcels.map((p) => {
    // Derive the geographic center from the polygon ring itself so the
    // label marker sits inside its parcel without extra bookkeeping.
    const [lng, lat] = polygonCenter(p.geometry);
    return {
      type: 'Feature',
      properties: {
        id: p.id,
        khasra: p.khasra,
        owner: p.owner,
        areaAcres: p.areaAcres,
        status: p.status,
        ulpin: `29ABCD${String(p.id).padStart(11, '0')}`,
        center: [lng, lat],
        // Seed block is in Bhopal (MP:BPL) — tag ~every third parcel as falling
        // within the NH-46 widening project so the map shows a "🏗️ project" ribbon.
        // Keep the parcel `id` untouched; carry the project under projectId/Name.
        ...(p.id % 3 === 0
          ? { projectId: projectForDistrict('MP', 'BPL').id, projectName: projectForDistrict('MP', 'BPL').name }
          : {}),
      },
    geometry: {
        type: 'Polygon',
        coordinates: [p.geometry],
      },
    };
  }),
};

// Overall bounds of the block for initial camera fit
export function getBounds(features = PARCELS_GEOJSON.features) {
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
  for (const f of features) {
    for (const [lng, lat] of f.geometry.coordinates[0]) {
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}
