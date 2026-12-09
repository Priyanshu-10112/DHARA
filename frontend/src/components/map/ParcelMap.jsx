import { useRef, useEffect } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { getBounds } from '../../mock/parcels';
import { getParcelsForLocation } from '../../mock/parcelFactory';
import { STATES, INDIA_BOUNDS } from '../../mock/states';
import { tagAffectedParcels, alignmentBounds } from '../../mock/alignment';

/* ── Free raster basemaps (no API keys) ──────────────────────── */
// Glyph server that actually serves the default MapLibre font stack
// (Open Sans Regular / Arial Unicode MS Regular) — the demotiles
// server 404s on those and kills the text labels.
const GLYPHS = 'https://fonts.openmaptiles.org/{fontstack}/{range}.png';

const BASEMAPS = {
  light: {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  },
  detailed: {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© OpenStreetMap contributors, Tiles: HOT',
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
  },
  satellite: {
    version: 8,
    glyphs: GLYPHS,
    sources: {
      esri: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
      },
    },
    layers: [{ id: 'esri', type: 'raster', source: 'esri' }],
  },
};

const STATUS_COLOR = {
  Clear: '#16a34a',
  Pending: '#f59e0b',
  Disputed: '#dc2626',
};

// Middle of the country — the map boots on India, then the drill-down
// (focus) moves the camera. Avoids a flash of Bhopal on load.
const INDIA_CENTER = [
  (INDIA_BOUNDS[0][0] + INDIA_BOUNDS[1][0]) / 2,
  (INDIA_BOUNDS[0][1] + INDIA_BOUNDS[1][1]) / 2,
];

const EMPTY_FC = { type: 'FeatureCollection', features: [] };

export { BASEMAPS };

// Point the camera + parcel data at the current drill-down level.
//  - india  → whole country, parcels hidden
//  - state  → fly to the state centroid, parcels hidden
//  - city   → swap in that city's parcels, fit to them, show labels
// placeMarkers(features) is injected so the marker lifecycle stays tied
// to whichever map instance is live (it clears the previous set).
function applyFocus(map, focus, placeMarkers, alignmentRef) {
  if (!map.getSource('parcels') || !map.getLayer('parcels-fill')) return;

  const setParcelVisibility = (visible) => {
    for (const id of ['parcels-fill', 'parcels-outline']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    }
  };

  const { level, stateCode, districtCode } = focus;

  if (level === 'state') {
    setParcelVisibility(false);
    placeMarkers([]);
    const state = STATES.find((s) => s.code === stateCode);
    if (state) map.flyTo({ center: state.center, zoom: 5.5, essential: true });
    return;
  }

  if (level === 'city') {
    const data = getParcelsForLocation(stateCode, districtCode);
    if (!data.features.length) {
      setParcelVisibility(false);
      placeMarkers([]);
      return;
    }
    // When a project alignment is live, tag the parcels that lie under the
    // corridor so they render in the project highlight colour.
    const alignInfo = alignmentRef.current;
    if (alignInfo) {
      tagAffectedParcels(
        data.features,
        alignInfo.geometry,
        alignInfo.projectId,
        alignInfo.projectName,
      );
    }
    map.getSource('parcels').setData(data);
    setParcelVisibility(true);
    placeMarkers(data.features);
    map.fitBounds(getBounds(data.features), { padding: 60, essential: true });
    return;
  }

  // India
  setParcelVisibility(false);
  placeMarkers([]);
  map.fitBounds(INDIA_BOUNDS, { padding: 16, essential: true });
}

export default function ParcelMap({
  onSelect, onHover, selectedId, height = '100%', basemap = 'light',
  focus = { level: 'india' },
  alignment = null, alignmentProjectId = null, alignmentLabel = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]); // HTML khasra-number markers
  // Keep the latest props + focus in refs so load handlers don't go stale.
  const propsRef = useRef({ onSelect, onHover, selectedId, alignmentProjectId });
  const focusRef = useRef(focus);
  const alignmentRef = useRef(null);
  useEffect(() => {
    propsRef.current = { onSelect, onHover, selectedId, alignmentProjectId };
    focusRef.current = focus;
    alignmentRef.current = alignment ? { geometry: alignment, projectId: alignmentProjectId, projectName: alignmentLabel } : null;
  }, [onSelect,onHover,selectedId,alignmentProjectId,focus,alignment,alignmentLabel]);

  // Swap the HTML khasra labels for a given feature set. Pure DOM — no
  // glyph PBF, so immune to the "Unimplemented type: 4" render crash.
  const placeMarkers = (map, features) => {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    features.forEach((f) => {
      const center = f.properties?.center;
      if (!center) return;
      const el = document.createElement('div');
      el.className = 'parcel-label';
      el.textContent = f.properties.khasra;
      const marker = new maplibregl.Marker({ element: el, interactive: false })
        .setLngLat(center)
        .addTo(map);
      markersRef.current.push(marker);
    });
  };

  useEffect(() => {
    if (!containerRef.current) return;

    // Clean up any previous instance (React 19 StrictMode double-mount guard)
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      // Deep-clone: MapLibre mutates the style object in-place, which
      // breaks re-mounts (React StrictMode double-mount).
      style: JSON.parse(JSON.stringify(BASEMAPS[basemap])),
      center: INDIA_CENTER,
      zoom: 4.2,
      renderWorldCopies: true,
    });

    let cancelled = false;

    map.on('error', (e) => {
      if (cancelled) return;
      const msg = e?.error?.message || e?.message || JSON.stringify(e);
      console.error('[ParcelMap] Map error:', msg);
    });

    map.addControl(new maplibregl.NavigationControl(), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    // ── Add parcel source + geometry layers (data-agnostic) ─────
    // Idempotent: safe to call multiple times (from events, fallback, etc.)
    const setupParcels = () => {
      if (cancelled) return;
      if (map.getSource('parcels')) return; // already added
      if (!map.isStyleLoaded()) return; // style not ready

      try {
        map.addSource('parcels', { type: 'geojson', data: EMPTY_FC });

        // Fill + outline — pure geometry, no glyph dependency
        map.addLayer({
          id: 'parcels-fill',
          type: 'fill',
          source: 'parcels',
          paint: {
            'fill-color': [
              'match',
              ['get', 'status'],
              'Disputed', STATUS_COLOR.Disputed,
              'Pending', STATUS_COLOR.Pending,
              STATUS_COLOR.Clear,
            ],
            'fill-opacity': 0.45,
          },
        });

        map.addLayer({
          id: 'parcels-outline',
          type: 'line',
          source: 'parcels',
          paint: {
            'line-color': '#0f172a',
            'line-width': 2,
          },
        });

        // ── Alignment corridor (pure line layers — glyph-safe) ─────
        // Starts empty + hidden; the alignment effect feeds it the geometry.
        map.addSource('alignment-source', { type: 'geojson', data: EMPTY_FC });
        map.addLayer({
          id: 'alignment-casing',
          type: 'line',
          source: 'alignment-source',
          layout: { visibility: 'none' },
          paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': 0.9 },
        });
        map.addLayer({
          id: 'alignment-line',
          type: 'line',
          source: 'alignment-source',
          layout: { visibility: 'none' },
          paint: { 'line-color': '#FF9933', 'line-width': 4 },
        });

        applyHighlight(map, propsRef.current.selectedId, propsRef.current.alignmentProjectId);

        // ── Interactions ──
        map.on('click', 'parcels-fill', (e) => {
          if (e.features?.length && propsRef.current.onSelect)
            propsRef.current.onSelect(e.features[0].properties);
        });
        map.on('mouseenter', 'parcels-fill', () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'parcels-fill', () => {
          map.getCanvas().style.cursor = '';
          if (propsRef.current.onHover) propsRef.current.onHover(null, null);
        });
        map.on('mousemove', 'parcels-fill', (e) => {
          if (e.features?.length && propsRef.current.onHover)
            propsRef.current.onHover(e.features[0].properties, e);
        });

        // Boot on the current drill-down level (default: India)
        applyFocus(map, focusRef.current, (features) => placeMarkers(map, features), alignmentRef);
        applyAlignment(map, alignmentRef.current?.geometry);
      } catch (err) {
        console.error('[ParcelMap] Error setting up parcels:', err?.message || err);
      }
    };

    // ── Strategy 1: listen for style.load ──
    map.on('style.load', setupParcels);

    // ── Strategy 2: poll with setInterval (reliable fallback) ──
    //    Some tile errors prevent the `load` event entirely, so polling
    //    guarantees we add the source once the style is ready.
    const poll = setInterval(() => {
      if (cancelled) { clearInterval(poll); return; }
      if (map.isStyleLoaded()) {
        clearInterval(poll);
        setupParcels(); // idempotent
      }
    }, 200);

    // ── Strategy 3: single delayed fallback ──
    const fallback = setTimeout(() => {
      if (cancelled) return;
      if (!map.getSource('parcels')) {
        console.warn('[ParcelMap] Fallback: adding parcels after timeout');
        setupParcels();
      }
    }, 3000);

    mapRef.current = map;

    return () => {
      cancelled = true;
      clearInterval(poll);
      clearTimeout(fallback);
      // Remove HTML label markers before destroying the map
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [basemap]);

  // Re-apply the drill-down whenever it changes (map instance stays put)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    applyFocus(map, focus, (features) => placeMarkers(map, features), alignmentRef);
  }, [focus]);

  // Highlight the selected parcel with a darker fill
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded() || !map.getLayer('parcels-fill')) return;
    applyHighlight(map, selectedId, propsRef.current.alignmentProjectId);
  }, [selectedId, alignmentProjectId]);

  // Feed the corridor geometry to the alignment line layer, show it, and
  // fly the camera to it. Runs after the drill-down effect above, so it
  // lands last and takes the view.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    applyAlignment(map, alignment);
  }, [alignment]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height }}
    />
  );
}

// Shared paint-property helper so highlight logic is defined once.
// Precedence: selected parcel (navy) → project/affected parcel (saffron)
// → status colour. `projectId` is the app whose corridor is on screen.
function applyHighlight(map, selectedId, projectId) {
  map.setPaintProperty('parcels-fill', 'fill-color', [
    'case',
    ['==', ['get', 'projectId'], projectId ?? '__none__'],
    '#fb923c',
    [
      'match',
      ['get', 'status'],
      'Disputed', STATUS_COLOR.Disputed,
      'Pending', STATUS_COLOR.Pending,
      STATUS_COLOR.Clear,
    ],
  ]);
}
function applyAlignment(map, alignment) {
  const src = map.getSource('alignment-source');
  if (!src) return;

  if (alignment) {
    const fc = { type: 'FeatureCollection', features: [alignment] };
    src.setData(fc);
    for (const id of ['alignment-casing', 'alignment-line']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
    }
    const bounds = alignmentBounds(alignment);
    if (bounds) map.fitBounds(bounds, { padding: 90, essential: true });
  } else {
    src.setData(EMPTY_FC);
    for (const id of ['alignment-casing', 'alignment-line']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
    }
  }
}
