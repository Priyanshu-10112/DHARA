import { apiClient } from './apiClient';
import { API_BASE_URL } from '../config/env';

const get = async (path, config) => (await apiClient.get(path, config)).data.data;
const write = async (method, path, payload) =>
  (await apiClient.request({ method, url: path, data: payload, demoActor: true })).data.data;

export const noticeTypes = (signal) => get('/notice-types', { signal });
export const caseNotices = (id, signal) => get(`/applications/${id}/notices`, { signal });
export const publicNotices = (params, signal) => get('/public/notices', { params, signal });
export const noticeDetails = (id, signal) => Promise.all(
  ['associations', 'publications', 'versions', 'history'].map((suffix) => get(`/notices/${id}/${suffix}`, { signal })),
);
export const generateNotice = (id, typeCode) => write('post', `/applications/${id}/notices/generate`, { typeCode });
export const reviseNotice = (id, payload) => write('put', `/notices/${id}`, payload);
export const noticeAction = (id, action, payload) => write('post', `/notices/${id}/${action}`, payload);
export const noticeFileUrl = (id, suffix, publicFile = false) =>
  `${API_BASE_URL.replace(/\/$/, '')}/${publicFile ? 'public/' : ''}notices/${encodeURIComponent(id)}/${suffix}`;

export const supportingDocumentUrl = (id, version) =>
  `${API_BASE_URL.replace(/\/$/, '')}/documents/${id}/versions/${version}/download`;
