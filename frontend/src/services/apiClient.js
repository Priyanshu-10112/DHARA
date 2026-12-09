import axios from 'axios';
import { API_BASE_URL } from '../config/env';
import { readDemoUser } from './demoUserStorage';

export const DEMO_USER_HEADER = 'X-Demo-User-Id';
export const apiClient = axios.create({ baseURL: API_BASE_URL });

apiClient.interceptors.request.use((request) => {
  if (request.demoActor && !request.headers.has(DEMO_USER_HEADER)) {
    const user = readDemoUser();
    if (user.source === 'backend' && Number.isSafeInteger(user.id) && user.id > 0) {
      request.headers.set(DEMO_USER_HEADER, String(user.id));
    }
  }
  return request;
});
