/**
 * 8 Mock users — one per official stakeholder role (LARR Act 2013 / SIH26016)
 * role key is used throughout the app for routing, filtering, and permissions.
 */
export const MOCK_USERS = [
  {
    id: 'user-lrb-1',
    name: 'Arjun Mehta',
    role: 'lrb',
    fullRole: 'Land Requiring Body',
    org: 'National Highways Authority of India (NHAI)',
    phone: '9811001001',
    email: 'arjun.mehta@nhai.gov.in',
    state: 'MP',
    district: 'Bhopal',
  },
  {
    id: 'user-lao-1',
    name: 'Priya Sharma',
    role: 'lao',
    fullRole: 'Land Acquisition Officer',
    org: 'District Collectorate, Bhopal',
    phone: '9123456789',
    email: 'priya.sharma@mp.gov.in',
    state: 'MP',
    district: 'Bhopal',
    circle: 'Huzur Division',
  },
  {
    id: 'user-district-1',
    name: 'Ramesh Tiwari',
    role: 'district',
    fullRole: 'District Administration',
    org: 'District Collectorate, Bhopal',
    phone: '9811002002',
    email: 'collector.bhopal@mp.gov.in',
    state: 'MP',
    district: 'Bhopal',
  },
  {
    id: 'user-state-1',
    name: 'Sunita Rao',
    role: 'state',
    fullRole: 'State Government',
    org: 'Revenue Department, Government of Madhya Pradesh',
    phone: '9811003003',
    email: 'revenue.mp@mp.gov.in',
    state: 'MP',
  },
  {
    id: 'user-central-1',
    name: 'Vikram Nair',
    role: 'central',
    fullRole: 'Central Ministry',
    org: 'Ministry of Rural Development, Govt. of India',
    phone: '9000000001',
    email: 'secretary.dolr@gov.in',
    level: 'national',
  },
  {
    id: 'user-rr-1',
    name: 'Kavitha Devi',
    role: 'rr',
    fullRole: 'Rehabilitation & Resettlement Authority',
    org: 'R&R Authority, Madhya Pradesh',
    phone: '9811004004',
    email: 'rr.authority@mp.gov.in',
    state: 'MP',
  },
  {
    id: 'user-pia-1',
    name: 'Suresh Bansal',
    role: 'pia',
    fullRole: 'Project Implementing Agency',
    org: 'MP Power Transmission Company Ltd.',
    phone: '9876543210',
    email: 'suresh.bansal@mpptcl.gov.in',
    state: 'MP',
  },
  {
    id: 'user-policy-1',
    name: 'Dr. Ananya Krishnan',
    role: 'policy',
    fullRole: 'Policy Maker',
    org: 'NITI Aayog / Department of Land Resources',
    phone: '9000000002',
    email: 'ananya.k@niti.gov.in',
    level: 'national',
  },
];

/**
 * Role → dashboard route mapping
 */
export const ROLE_DASHBOARD = {
  lrb: '/dashboard/lrb',
  lao: '/dashboard/lao',
  district: '/dashboard/district',
  state: '/dashboard/state',
  central: '/dashboard/central',
  rr: '/dashboard/rr',
  pia: '/dashboard/pia',
  policy: '/dashboard/policy',
};
