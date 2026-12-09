import { API_BASE_URL } from '../config/env';
import { apiClient } from './apiClient';

const applicationGis = (id) => `/applications/${encodeURIComponent(id)}/gis`;

async function get(path, signal, params, raw = false) {
  const { data } = await apiClient.get(path, { signal, params });
  return raw ? data : data.data;
}

export const getBoundaryGeometry = (id, signal) => get(`${applicationGis(id)}/boundary/geojson`, signal, null, true);
export const getCaseParcels = (id, signal) => get(`${applicationGis(id)}/parcels/geojson`, signal, { nearby: true }, true);
export const getAllParcels = (signal) => get('/land-parcels/geojson', signal, null, true);
export const getGisSummary = (id, signal) => get(`${applicationGis(id)}/summary`, signal);
export const getOverlaps = (id, signal) => get(`${applicationGis(id)}/overlaps`, signal);
export const getGisHistory = (id, signal) => get(`${applicationGis(id)}/history`, signal);
export const getParcelOwners = (id, signal) => get(`/land-parcels/${id}/owners`, signal);
export const searchParcels = (identifier, signal) => get('/land-parcels/search', signal,
  identifier.toUpperCase().startsWith('DEMO-') ? { ulpin: identifier } : { khasraNumber: identifier });

export const sampleGeometryUrl = (id) => `${API_BASE_URL}${applicationGis(id)}/boundary/geojson?download=true`;
export async function reviewGis(id, decision, expectedVersion, remarks) {
  const { data } = await apiClient.post(`${applicationGis(id)}/${decision}`, { expectedVersion, remarks }, { demoActor: true });
  return data.data;
}

export async function importGeometry(id, phase, file, name, expectedVersion) {
  const form = new FormData();
  form.set('file', file);
  if (phase === 'commit') {
    form.set('name', name);
    if (expectedVersion != null) form.set('expectedVersion', expectedVersion);
  }
  const path = `${applicationGis(id)}/import${phase === 'preview' ? '/preview' : ''}`;
  const { data } = await apiClient.post(path, form, { demoActor: true });
  return data.data;
}
