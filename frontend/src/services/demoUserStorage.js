const STORAGE_KEY = 'user';
export const DEMO_USER_CHANGED = 'dhara:authchange';

export function readDemoUser() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

export function storeDemoUser(user) {
  if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  else localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(DEMO_USER_CHANGED));
}
