import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { createLeafletGisMap } from './leafletGisMap';
import { BASEMAPS } from './ParcelMap';
import { useLanguage } from '../i18n/LanguageProvider';

export const EMPTY_GEOMETRY = { type: 'FeatureCollection', features: [] };
const GROUPS = [
  { key: 'nearby', color: '#94a3b8', condition: ['!', ['has', 'acquisitionTypeString']] },
  { key: 'full', color: '#12805c', condition: ['==', ['get', 'acquisitionTypeString'], 'FULL'] },
  { key: 'partial', color: '#d97706', condition: ['==', ['get', 'acquisitionTypeString'], 'PARTIAL'] },
  { key: 'boundary', color: '#174481' },
  { key: 'overlap', color: '#b91c1c' },
  { key: 'basemap', color: '#64748b' },
];

const FIELD_GROUPS = [
  { key: 'fieldInspections', color: '#1d4ed8' }, { key: 'fieldIssues', color: '#d97706' },
  { key: 'fieldPossession', color: '#7e22ce' },
];

function fit(map, data) {
  const bounds = new maplibregl.LngLatBounds();
  const extend = (coordinates) => {
    if (!Array.isArray(coordinates)) return;
    if (typeof coordinates[0] === 'number') bounds.extend(coordinates.slice(0, 2));
    else coordinates.forEach(extend);
  };
  data?.features.forEach((feature) => extend(feature.geometry?.coordinates));
  if (!bounds.isEmpty()) map.fitBounds(bounds, { padding: 30, duration: 0, maxZoom: 17 });
}

export default function GisMapCanvas({ parcels, boundary, overlaps, preview, selected, onSelect, useLeaflet = false, field, showField = false, focusedField, onFieldSelect }) {
  const { t } = useLanguage();
  const container = useRef(null);
  const instance = useRef(null);
  const leaflet = useRef(null);
  const onPick = useRef(onSelect);
  const onFieldPick = useRef(onFieldSelect);
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [visible, setVisible] = useState(() => Object.fromEntries([
    ...GROUPS.map(({ key }) => [key, key !== 'basemap' || useLeaflet]),
    ...FIELD_GROUPS.map(({ key }) => [key, showField && key === 'fieldInspections']),
  ]));
  useEffect(() => { onPick.current = onSelect; }, [onSelect]);
  useEffect(() => { onFieldPick.current = onFieldSelect; }, [onFieldSelect]);
  useEffect(() => {
    if (ready && leaflet.current) leaflet.current.updateField(field?.features || []);
  }, [ready, field]);
  useEffect(() => {
    if (ready && focusedField && leaflet.current) leaflet.current.fit({ type:'FeatureCollection', features:[focusedField] });
  }, [ready, focusedField]);

  useEffect(() => {
    let map;
    try {
      const base = BASEMAPS.light;
      if (useLeaflet) {
        const renderer = createLeafletGisMap(container.current, GROUPS, BASEMAPS.satellite.sources.esri,
          (id) => onPick.current(Number(id)), (feature) => onFieldPick.current?.(feature));
        leaflet.current = renderer;
        setReady(true);
        return () => { leaflet.current = null; renderer.destroy(); };
      }
      map = new maplibregl.Map({
        container: container.current,
        center: [78.5, 23.7],
        zoom: 5,
        maxZoom: 20,
        style: {
          version: 8,
          sources: {
            osm: { ...base.sources.osm, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' },
            parcels: { type: 'geojson', data: EMPTY_GEOMETRY },
            boundary: { type: 'geojson', data: EMPTY_GEOMETRY },
            overlap: { type: 'geojson', data: EMPTY_GEOMETRY },
            selected: { type: 'geojson', data: EMPTY_GEOMETRY },
            preview: { type: 'geojson', data: EMPTY_GEOMETRY },
          },
          layers: [
            { id: 'background', type: 'background', paint: { 'background-color': '#e4ecf1' } },
            ...base.layers.map((layer) => ({ ...layer, id: 'basemap', layout: { visibility: 'none' } })),
            ...GROUPS.filter(({ condition }) => condition).map(({ key, color, condition }) => ({
              id: key, type: 'fill', source: 'parcels', filter: condition,
              paint: { 'fill-color': color, 'fill-opacity': key === 'nearby' ? 0.27 : 0.55, 'fill-outline-color': '#334155' },
            })),
            { id: 'boundary', type: 'line', source: 'boundary', paint: { 'line-color': '#174481', 'line-width': 4 } },
            { id: 'overlap', type: 'fill', source: 'overlap', paint: { 'fill-color': '#b91c1c', 'fill-opacity': 0.55 } },
            { id: 'preview', type: 'line', source: 'preview', paint: { 'line-color': '#7e22ce', 'line-width': 4, 'line-dasharray': [2, 2] } },
            { id: 'selected', type: 'line', source: 'selected', paint: { 'line-color': '#111827', 'line-width': 4 } },
          ],
        },
      });
      instance.current = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.on('load', () => setReady(true));
      map.on('click', (event) => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['full', 'partial', 'nearby'] })[0];
        if (feature) onPick.current(Number(feature.properties.id));
      });
      const observer = new ResizeObserver(() => map.resize());
      observer.observe(container.current);
      return () => { observer.disconnect(); instance.current = null; map.remove(); };
    } catch {
      map?.remove();
      setUnavailable(true);
    }
  }, [useLeaflet]);

  useEffect(() => {
    if (!ready) return;
    if (leaflet.current) {
      leaflet.current.update({ parcels, boundary, overlaps, preview, selected });
      return;
    }
    if (!instance.current) return;
    const map = instance.current;
    const styled = parcels.features.map((feature) => ({
      ...feature,
      properties: { id: feature.properties.id, ...(feature.properties.acquisitionType
        ? { acquisitionTypeString: feature.properties.acquisitionType } : {}) },
    }));
    map.getSource('parcels')?.setData({ type: 'FeatureCollection', features: styled });
    map.getSource('boundary')?.setData(boundary);
    map.getSource('overlap')?.setData(overlaps);
    map.getSource('preview')?.setData(preview || EMPTY_GEOMETRY);
    map.getSource('selected')?.setData(selected ? { type: 'FeatureCollection', features: [selected] } : EMPTY_GEOMETRY);
  }, [ready, parcels, boundary, overlaps, preview, selected]);

  useEffect(() => {
    if (!ready) return;
    if (leaflet.current) {
      leaflet.current.setVisibility(visible);
      return;
    }
    if (!instance.current) return;
    for (const { key } of GROUPS) {
      const value = visible[key];
      instance.current.setLayoutProperty(key, 'visibility', value ? 'visible' : 'none');
    }
  }, [ready, visible]);

  useEffect(() => {
    if (!ready) return;
    const target = selected ? { type: 'FeatureCollection', features: [selected] }
      : preview || (boundary.features.length ? boundary : parcels);
    if (leaflet.current) leaflet.current.fit(target);
    else if (instance.current) fit(instance.current, target);
  }, [ready, selected, preview, boundary, parcels]);

  return (
    <div className="space-y-3">
      <div ref={container} aria-label={t('gis.map')} className={`isolate rounded-lg border bg-[#e4ecf1] ${unavailable ? 'hidden' : 'h-[430px]'}`} />
      {unavailable && <p role="status" className="text-sm text-slate-600">{t('gis.mapUnavailable')}</p>}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
        {(useLeaflet && field ? [...GROUPS, ...FIELD_GROUPS] : GROUPS).map(({ key, color }) => (
          <label key={key} className="flex items-center gap-2">
            <input type="checkbox" checked={visible[key]} onChange={(event) => {
              const checked = event.target.checked;
              setVisible((current) => ({ ...current, [key]: checked }));
            }} />
            <span className="h-2.5 w-2.5 rounded" style={{ backgroundColor: color }} />
            {t(useLeaflet && key === 'basemap' ? 'gis.layer.satellite' : `gis.layer.${key}`)}
          </label>
        ))}
        <button type="button" className="text-navy underline disabled:opacity-50" disabled={!ready || !boundary.features.length}
          onClick={() => {
            if (leaflet.current) leaflet.current.fit(boundary);
            else if (instance.current) fit(instance.current, boundary);
          }}>{t('gis.zoomBoundary')}</button>
      </div>
    </div>
  );
}
