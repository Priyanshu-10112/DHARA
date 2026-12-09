import { API_BASE_URL } from '../config/env';
import { apiClient } from './apiClient';

export async function financeGet(path, signal, demoActor = false) {
  return (await apiClient.get(path, { signal, demoActor })).data.data;
}

export async function financePost(path, payload) {
  return (await apiClient.post(path, payload, { demoActor: true })).data.data;
}

export const financeUrl = (path) => `${API_BASE_URL}${path}`;
export const financeError = (error) => error.response?.data?.violations?.map((detail) => detail.message).join(' ')
  || error.response?.data?.message || 'The demonstration financial request could not be completed.';
export const casePath = (id) => `/applications/${encodeURIComponent(id)}`;
