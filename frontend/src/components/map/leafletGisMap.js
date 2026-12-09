import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const stroke = { color: '#334155', weight: 1 };
const fitOptions = { padding: [30, 30], maxZoom: 17, animate: false };

export function createLeafletGisMap(container, groups, tileSource, onSelect, onFieldSelect) {
  const map = L.map(container, {
    center: [23.7, 78.5], zoom: 5, maxZoom: 20, zoomSnap: 0,
    zoomControl: false, attributionControl: false,
  });
  L.control.zoom({ position: 'topright' }).addTo(map);
  const attribution = L.control.attribution({ prefix: false });
  const basemap = L.tileLayer(tileSource.tiles[0], {
    tileSize: tileSource.tileSize, maxNativeZoom: tileSource.maxzoom, maxZoom: 20,
    attribution: tileSource.attribution,
  });

  function overlay(key, order, options) {
    const pane = map.createPane(key);
    pane.style.zIndex = order;
    return L.geoJSON(null, { pane: key, ...options });
  }

  const parcels = Object.fromEntries(groups.filter(({ condition }) => condition).map(({ key, color }, index) => [
    key, overlay(key, 410 + index, {
      style: { ...stroke, fillColor: color, fillOpacity: key === 'nearby' ? 0.27 : 0.55 },
      onEachFeature: (feature, layer) => layer.on('click', () => onSelect(feature.properties.id)),
    }),
  ]));
  const boundary = overlay('boundary', 420, { interactive: false, style: { color: '#174481', weight: 4, fill: false } });
  const overlap = overlay('overlap', 421, { interactive: false, style: { color: '#b91c1c', fillOpacity: 0.55, weight: 1 } });
  const preview = overlay('preview', 422, { interactive: false, style: { color: '#7e22ce', weight: 4, dashArray: '8 8', fill: false } }).addTo(map);
  const selected = overlay('selected', 423, { interactive: false, style: { color: '#111827', weight: 4, fill: false } }).addTo(map);
  function pointOverlay(key, order, color) {
    return overlay(key, order, {
      pointToLayer: (feature, point) => L.circleMarker(point, {
        pane: key, radius: 8, weight: 2, color: '#fff', fillOpacity: 0.95,
        fillColor: feature.properties.spatialResult === 'OUTSIDE' ? '#b91c1c'
          : feature.properties.status === 'VERIFIED' ? '#12805c' : color,
      }),
      onEachFeature: (feature, layer) => {
        layer.on('click', () => onFieldSelect?.(feature));
        const caption = document.createElement('span');
        caption.textContent = feature.properties.reference;
        layer.bindTooltip(caption);
      },
    });
  }

  const inspections = pointOverlay('fieldInspections', 429, '#1d4ed8');
  const issues = pointOverlay('fieldIssues', 428, '#d97706');
  const possession = overlay('fieldPossession', 426, {
    interactive: false, style: (feature) => ({
      color: feature.properties.status === 'HANDOVER_RECORDED' ? '#059669' : '#7e22ce', weight: 3,
      fillOpacity: 0.12, dashArray: '5 3',
    }),
  });
  const layers = { ...parcels, boundary, overlap, basemap, fieldInspections: inspections, fieldIssues: issues, fieldPossession: possession };

  function setGeometry(layer, data) {
    layer.clearLayers();
    if (data) layer.addData(data);
  }

  const observer = new ResizeObserver(() => map.invalidateSize({ pan: false }));
  observer.observe(container);

  return {
    update(data) {
      const parcelsByType = { full: [], partial: [], nearby: [] };
      for (const feature of data.parcels.features) {
        const type = feature.properties.acquisitionType;
        const key = type === 'FULL' ? 'full' : type === 'PARTIAL' ? 'partial' : 'nearby';
        parcelsByType[key].push(feature);
      }
      for (const [key, layer] of Object.entries(parcels)) setGeometry(layer, parcelsByType[key]);
      setGeometry(boundary, data.boundary);
      setGeometry(overlap, data.overlaps);
      setGeometry(preview, data.preview);
      setGeometry(selected, data.selected);
    },
    updateField(features) {
      setGeometry(inspections, features.filter((feature) => feature.properties.kind === 'INSPECTION'));
      setGeometry(issues, features.filter((feature) => feature.properties.kind === 'ISSUE'));
      setGeometry(possession, features.filter((feature) => feature.properties.kind === 'POSSESSION'));
    },
    setVisibility(visible) {
      if (visible.basemap) attribution.addTo(map);
      for (const [key, layer] of Object.entries(layers)) {
        if (visible[key]) map.addLayer(layer);
        else map.removeLayer(layer);
      }
      if (!visible.basemap) attribution.remove();
    },
    fit(data) {
      const bounds = L.geoJSON(data).getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, fitOptions);
    },
    destroy() {
      observer.disconnect();
      map.remove();
    },
  };
}
