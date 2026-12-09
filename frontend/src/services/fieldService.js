import { API_BASE_URL } from '../config/env';
import { apiClient } from './apiClient';

const esc=(value) => encodeURIComponent(value);
export const fieldCase=(caseId) => `/applications/${esc(caseId)}`;
export const fieldUrl=(path) => `${API_BASE_URL}${path}`;
export async function fieldGet(path,signal,params) {
  return (await apiClient.get(path,{ signal,params,demoActor:true })).data;
}
export async function fieldRead(path,signal,params) { return (await fieldGet(path,signal,params)).data; }
export async function fieldWrite(path,body) { return (await apiClient.post(path,body,{ demoActor:true })).data.data; }
export const fieldError=(failure) => failure.response?.data?.violations?.map((value) => value.message).join(' ')
  || failure.response?.data?.message || 'The field request could not be completed.';
