import { API_BASE_URL } from '../config/env';
import { apiClient } from './apiClient';

const caseDocuments = (id) => `/applications/${encodeURIComponent(id)}/documents`;
const document = (id) => `/documents/${id}`;

async function get(path, signal) {
  const { data } = await apiClient.get(path, { signal });
  return data.data;
}

export const getDocuments = (id, signal) => get(caseDocuments(id), signal);
export const getDocumentRequirements = (id, signal) => get(`${caseDocuments(id)}/requirements`, signal);
export const getDocumentTypes = (signal) => get('/document-types', signal);
export const getDocumentStages = (signal) => get('/workflow/stages', signal);
export const getVersions = (id, signal) => get(`${document(id)}/versions`, signal);
export const getDecisions = (id, signal) => get(`${document(id)}/history`, signal);

export async function getPreview(id, signal) {
  const { data } = await apiClient.get(`${document(id)}/preview`, { signal, responseType: 'blob' });
  return data;
}

export const downloadUrl = (id, versionId) => `${API_BASE_URL}${document(id)}${versionId ? `/versions/${versionId}` : ''}/download`;

async function upload(path, fields, onUploadProgress) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== '' && value != null) body.append(key, value);
  }
  const { data } = await apiClient.post(path, body, { demoActor: true, onUploadProgress });
  return data.data;
}

export const uploadDocument = (id, fields, progress) => upload(caseDocuments(id), fields, progress);
export const uploadVersion = (id, fields, progress) => upload(`${document(id)}/versions`, fields, progress);

export async function decideDocument(id, mode, request) {
  const { data } = await apiClient.post(`${document(id)}/${mode}`, request, { demoActor: true });
  return data.data;
}
