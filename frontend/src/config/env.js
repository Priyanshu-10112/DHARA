// Central config read from .env
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
export const USE_APPLICATION_API = import.meta.env.VITE_USE_MOCK_APPLICATIONS !== 'true';
export const WORKFLOW_REVIEW_ROLES = ['pia', 'lao', 'district', 'state', 'rr', 'central', 'policy'];
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

// ──────────────────────────────────────────────────────────────
// BRANDING — single source of truth for every visible name/string.
// Taaki naam/provincial ek jagah se badal jaye:
//   1. VITE_APP_NAME in .env (or below defaults)
//   2. ministry/department/tagline yahan update karo
// Kisi bhi page mein ye strings direct hardcode mat karo.
// ──────────────────────────────────────────────────────────────
const DEFAULT_NAME = 'DHARA';

const nameSlug = () =>
  (import.meta.env.VITE_APP_NAME || DEFAULT_NAME).replace(/[^a-zA-Z0-9]+/g, '').toLowerCase();

export const BRANDING = {
  name: import.meta.env.VITE_APP_NAME || DEFAULT_NAME,
  nameHindi: import.meta.env.VITE_APP_NAME_HI || 'धरा',
  govt: 'Government of India',
  govtHindi: 'भारत सरकार',
  ministry: 'Ministry of Rural Development',
  ministryHindi: 'ग्रामीण विकास मंत्रालय',
  department: 'Department of Land Resources',
  departmentHindi: 'भूमि संसाधन विभाग',
  tagline: 'Digital Hub for Acquisition, Rehabilitation & Administration',
  taglineHindi: 'अधिग्रहण, पुनर्वास एवं प्रशासन के लिए डिजिटल हब',
  helpdesk: '1800-XXX-XXXX',
  email: `support@${nameSlug()}.gov.in`,
  credit:
    'Content owned, maintained & updated by the Department of Land Resources, Ministry of Rural Development, Government of India.',
};

// Back-compat export — naye code mein BRANDING.* use karo.
export const APP_NAME = BRANDING.name;