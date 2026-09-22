import { TRANSLATIONS } from './translations';

export const HI_LANG = 'hi';
export const EN_LANG = 'en';
export const STORAGE_KEY = 'bhumisetu_lang';

// Simple noun dictionary (kept for backward compat with Navbar nav links)
export const NOUNS = {
  home: { en: 'Home', hi: 'गृह पृष्ठ' },
  about: { en: 'About', hi: 'परिचय' },
  map: { en: 'Land Map', hi: 'भूमि मानचित्र' },
  track: { en: 'Track Status', hi: 'स्थिति ट्रैक करें' },
  dashboard: { en: 'Dashboard', hi: 'डैशबोर्ड' },
  apply: { en: 'Apply', hi: 'आवेदन करें' },
  officerPanel: { en: 'Officer Panel', hi: 'अधिकारी पैनल' },
  adminPanel: { en: 'Admin Panel', hi: 'प्रशासन पैनल' },
  help: { en: 'Help', hi: 'सहायता' },
  contact: { en: 'Contact', hi: 'संपर्क' },
  login: { en: 'Login', hi: 'लॉगिन' },
  logout: { en: 'Logout', hi: 'लॉगआउट' },
  helpline: { en: 'Toll Free', hi: 'टोल फ्री' },
  language: { en: 'हिंदी', hi: 'English' },
  notifications: { en: 'Notifications', hi: 'सूचनाएँ' },
  reports: { en: 'Reports', hi: 'रिपोर्ट' },
};

/**
 * Translate a dotted key with optional variable interpolation.
 * t('track.detail.title', { id: '123' }) → 'अधिग्रहण परियोजना #123'
 */
export function translate(key, lang, vars) {
  // 1. Check TRANSLATIONS first (dotted keys)
  const entry = TRANSLATIONS[key];
  if (entry) {
    let str = lang === HI_LANG ? entry.hi : entry.en;
    if (vars && typeof str === 'string') {
      Object.keys(vars).forEach((k) => {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), vars[k]);
      });
    }
    return str;
  }
  // 2. Check NOUNS (simple keys)
  const noun = NOUNS[key];
  if (noun) {
    return lang === HI_LANG ? noun.hi : noun.en;
  }
  // 3. Fallback: return the key itself
  return key;
}

export function detectInitialLang() {
  if (typeof localStorage === 'undefined') return EN_LANG;
  return localStorage.getItem(STORAGE_KEY) === HI_LANG ? HI_LANG : EN_LANG;
}
