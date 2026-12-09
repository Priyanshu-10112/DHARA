import { apiClient } from './apiClient';
import { API_BASE_URL } from '../config/env';

const path = (reference) => `/grievances/${encodeURIComponent(reference)}`;
const casePath = (reference) => `/applications/${encodeURIComponent(reference)}/grievances`;
const get = async (url, signal, params, demoActor = false) =>
  (await apiClient.get(url, { signal, params, demoActor })).data.data;
const post = async (url, payload) => (await apiClient.post(url, payload, { demoActor: true })).data.data;

export const grievanceCategories = (signal) => get('/grievance-categories', signal);
export const grievanceOfficers = (signal) => get('/grievance-officers', signal);
export const grievanceQueue = (scope, params, signal) => get(`/grievances/${scope}`, signal, params, true);
export const caseGrievances = (reference, params, signal) => get(casePath(reference), signal, params);
export const grievanceSummary = (reference, signal) => get(`${casePath(reference)}/summary`, signal);
export const grievanceNotices = (reference, signal) => get(`${casePath(reference)}/eligible-notices`, signal);
export const trackGrievance = (reference, signal) => get(`/public${path('track')}/${encodeURIComponent(reference)}`, signal);
export const fileGrievance = (payload) => post('/grievances', payload);
export const grievanceAction = (reference, action, payload) => post(`${path(reference)}/${action}`, payload);
export const hearingAction = (id, action, payload) => post(`/grievance-hearings/${id}/${action}`, payload);
export const getGrievance = (reference, signal) => get(path(reference), signal);
export const grievanceRelated = (reference, suffix, signal) => get(`${path(reference)}/${suffix}`, signal, undefined, suffix === 'responses');

export function uploadGrievanceFile(reference, version, file) {
  const data = new FormData();
  data.set('file', file);
  data.set('version', version);
  return post(`${path(reference)}/documents`, data);
}

export const grievanceEvidenceUrl = (reference, id, action) =>
  `${API_BASE_URL}${path(reference)}/documents/${id}/${action}`;

export const grievanceError = (failure) => failure.response?.data?.violations?.map((item) => item.message).join(' ')
  || failure.response?.data?.message || 'The grievance request could not be completed.';

export const GRIEVANCE_OFFICER_ROLES = ['lao', 'district', 'rr', 'state', 'central'];
