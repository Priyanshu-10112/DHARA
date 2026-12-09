import { USE_MOCK } from '../config/env';
import { MOCK_USERS, ROLE_DASHBOARD } from '../mock/users';
import { apiClient, DEMO_USER_HEADER } from './apiClient';

const timeout = 5000;
const isUnavailable = (error) => error.isAxiosError && error.code !== 'ERR_CANCELED'
  && (!error.response || error.response.status >= 500);

export async function getDemoUsers(signal) {
  try {
    const { data } = await apiClient.get('/users', { signal, timeout });
    const users = data.data.filter((user) => Object.hasOwn(ROLE_DASHBOARD, user.role));
    return { users, offline: false };
  } catch (error) {
    if (!USE_MOCK || !isUnavailable(error)) throw error;
    return { users: MOCK_USERS.map((user) => ({ ...user, source: 'mock', active: true })), offline: true };
  }
}

export async function selectDemoUser(user, signal) {
  if (user.source === 'mock') return user;

  const { data: current } = await apiClient.get('/users/me', {
    headers: { [DEMO_USER_HEADER]: String(user.id) }, signal, timeout,
  });
  const { data: jurisdictions } = await apiClient.get('/jurisdictions', { signal, timeout });

  const byId = new Map(jurisdictions.data.map((jurisdiction) => [jurisdiction.id, jurisdiction]));
  const ancestors = new Map();
  let jurisdiction = current.data.jurisdiction;
  while (jurisdiction && !ancestors.has(jurisdiction.type)) {
    ancestors.set(jurisdiction.type, jurisdiction);
    jurisdiction = byId.get(jurisdiction.parentId);
  }

  return {
    ...current.data,
    source: 'backend',
    state: ancestors.get('STATE')?.code,
    district: ancestors.get('DISTRICT')?.name,
    circle: ancestors.get('TEHSIL')?.name || ancestors.get('DIVISION')?.name,
    level: current.data.jurisdiction?.type === 'COUNTRY' ? 'national' : undefined,
  };
}

export async function restoreDemoUser(saved, signal) {
  if (!Object.hasOwn(ROLE_DASHBOARD, saved.role)) return null;

  if (saved.source !== 'backend') {
    if (!MOCK_USERS.some((user) => user.id === saved.id && user.role === saved.role)) return null;
    const { users } = await getDemoUsers(signal);
    const replacement = users.find((user) => user.role === saved.role);
    return replacement ? selectDemoUser(replacement, signal) : null;
  }

  if (!Number.isSafeInteger(saved.id) || saved.id < 1) return null;
  try {
    const user = await selectDemoUser(saved, signal);
    return user.active && Object.hasOwn(ROLE_DASHBOARD, user.role) ? user : null;
  } catch (error) {
    if ([400, 404].includes(error.response?.status)) return null;
    throw error;
  }
}
