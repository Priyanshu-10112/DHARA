// Mock notifications & published documents for the public Notices page.
// v4 Spec: Preliminary notifications, Declarations, Awards, SIA report/SIMP, Approved R&R scheme.
import { MOCK_APPLICATIONS } from './applications';
import { MOCK_STAGES } from './stages';
import { USE_MOCK } from '../config/env';
import { getAllLiveApps } from '../services/applicationService';

// Machine → translation suffix maps so both EN and HI display resolve through
// `t()`. `type`/`status` stay as stable keys (used for GAZETTE/TYPE_BADGE lookups
// and filtering); the display text is derived via these maps.
export const NOTICE_TYPE_KEY = {
  'Preliminary Notification': 'preliminary',
  'Land Freeze Notice': 'freeze',
  'Declaration': 'declaration',
  'R&R Scheme Approval': 'rr',
  'SIA Report': 'sia',
  'Award': 'award',
  'Possession Notice': 'possession',
};
export const NOTICE_STATUS_KEY = {
  Published: 'published',
  Approved: 'approved',
  Executed: 'executed',
  'In Effect': 'inEffect',
  Pending: 'pending',
};

// Real, downloadable gazette PDFs generated into public/notices (see
// scripts/generate-gazettes.mjs). Each notice links to its type's gazette.
const GAZETTE = {
  'Preliminary Notification': '/notices/preliminary-notification.pdf',
  'Land Freeze Notice':       '/notices/land-freeze-notice.pdf',
  'Declaration':              '/notices/declaration.pdf',
  'R&R Scheme Approval':      '/notices/rr-scheme-approval.pdf',
  'SIA Report':               '/notices/sia-report.pdf',
  'Award':                    '/notices/award.pdf',
  'Possession Notice':        '/notices/possession-notice.pdf',
};
export const gazetteUrl = (type) => GAZETTE[type] || null;

// Deterministic notice generation per application.
// Export so callers with the live `app` object (e.g. a project created this
// session) can generate its notices on the fly — the static MOCK_NOTICES
// array can only ever cover the seeded projects.
export function noticesForApp(app) {
  if (!USE_MOCK) return app.notices || [];
  const stageDay = index => (app.stageDates?.[index] || app.activity?.find(e => e.stage === MOCK_STAGES[index].label)?.time || app.stageEnteredAt || app.updatedAt).slice(0,10);
  const sample = app.sample ?? MOCK_APPLICATIONS.some(a => a.id === app.id);
  const out = [];

  // s.11(1) Preliminary Notification — ~30 days after appliedAt
  if (app.stageIndex >= 3) {
    const d = stageDay(3);
    out.push({
      id: `notif-${app.id}-s11`,
      appId: app.id,
      projectName: app.projectName,
      type: 'Preliminary Notification',
      section: 's.11(1)',
      date: d,
      status: 'Published',
      description: `Preliminary notification under Section 11(1) for acquisition of ${app.landAreaAcres} acres in ${app.village}, ${app.district}, ${app.state}.`,
      descKey: 'notifications.desc.s11',
      descVars: { acres: app.landAreaAcres, village: app.village, district: app.district, state: app.state },
      pdfUrl: GAZETTE['Preliminary Notification'],
    });
  }

  // s.11(4) Freeze status — same as preliminary notification date (land freeze)
  if (app.stageIndex >= 3) {
    const d = stageDay(3);
    out.push({
      id: `notif-${app.id}-freeze`,
      appId: app.id,
      projectName: app.projectName,
      type: 'Land Freeze Notice',
      section: 's.11(4)',
      date: d,
      status: 'In Effect',
      description: `Land transactions frozen in notified area per Section 11(4). No sale/transfer/mortgage without Collector permission.`,
      descKey: 'notifications.desc.freeze',
      descVars: {},
      pdfUrl: GAZETTE['Land Freeze Notice'],
    });
  }

  // s.19(1) Declaration — ~180 days after appliedAt (stage 5+)
  if (app.compliance?.s19_2?.status === 'cleared') {
    const d = (app.compliance.s19_2.clearedAt || stageDay(5)).slice(0,10);
    out.push({
      id: `notif-${app.id}-s19`,
      appId: app.id,
      projectName: app.projectName,
      type: 'Declaration',
      section: 's.19(1)',
      date: d,
      status: 'Published',
      description: `Declaration under Section 19(1) that the land is needed for public purpose. Gazette notification GN-${app.id.slice(-6).toUpperCase()} issued.`,
      descKey: 'notifications.desc.s19',
      descVars: { gazette: `GN-${app.id.slice(-6).toUpperCase()}` },
      pdfUrl: GAZETTE['Declaration'],
    });
  }

  // s.19(2) R&R Scheme Approval — same as declaration
  if (app.scheme?.status === 'approved') {
    const d = (app.scheme.publishedAt || stageDay(5)).slice(0,10);
    out.push({
      id: `notif-${app.id}-rr-approval`,
      appId: app.id,
      projectName: app.projectName,
      type: 'R&R Scheme Approval',
      section: 's.19(2) / s.17(2)',
      date: d,
      status: 'Approved',
      description: `R&R scheme approved by Commissioner for R&R under Section 17(2). Affected families: ${(app.scheme.familiesCovered ?? app.families?.length ?? 0)}.`,
      descKey: 'notifications.desc.rr',
      descVars: { families: (app.scheme.familiesCovered ?? app.families?.length ?? 0) },
      pdfUrl: GAZETTE['R&R Scheme Approval'],
    });
  }

  // SIA Report / SIMP — early stage
  if (app.stageIndex >= 2) {
    const d = stageDay(2);
    out.push({
      id: `notif-${app.id}-sia`,
      appId: app.id,
      projectName: app.projectName,
      type: 'SIA Report',
      section: 's.4-7',
      date: d,
      status: 'Published',
      description: `Social Impact Assessment report and Social Impact Management Plan (SIMP) published after public hearing.`,
      descKey: 'notifications.desc.sia',
      descVars: {},
      pdfUrl: GAZETTE['SIA Report'],
    });
  }

  // Award — stage 7+
  if (app.stageIndex >= 7) {
    const d = stageDay(7);
    out.push({
      id: `notif-${app.id}-award`,
      appId: app.id,
      projectName: app.projectName,
      type: 'Award',
      section: 's.23 / s.31',
      date: d,
      status: 'Published',
      description: `Land Acquisition Award and R&R Award declared under Sections 23 and 31. Compensation amounts published.`,
      descKey: 'notifications.desc.award',
      descVars: {},
      pdfUrl: GAZETTE['Award'],
    });
  }

  // Possession — stage 10
  if (app.closedAt) {
    const d = app.closedAt.slice(0,10);
    out.push({
      id: `notif-${app.id}-possession`,
      appId: app.id,
      projectName: app.projectName,
      type: 'Possession Notice',
      section: 's.38',
      date: d,
      status: 'Executed',
      description: `Possession taken under Section 38. Land handed over to PIA. Project execution commenced.`,
      descKey: 'notifications.desc.possession',
      descVars: {},
      pdfUrl: GAZETTE['Possession Notice'],
    });
  }

  for (const n of out) {
    if (!sample) n.pdfUrl = null;
    n.district = app.district;
    n.state = app.state;
  }

  return out;
}

export const MOCK_NOTICES = MOCK_APPLICATIONS.flatMap(noticesForApp);

/**
 * Live notice feed: the static seeded notices plus notices generated on the
 * fly for any application created THIS session (e.g. the Indore–Ujjain Road
 * demo project) so it appears on the public Notices page instantly.
 */
export function allNotices() {
  return getAllLiveApps().flatMap(noticesForApp);
}

// Group by type for filters
export const NOTICE_TYPES = [
  { key: 'all', label: 'All Notices' },
  { key: 'Preliminary Notification', label: 'Preliminary (s.11)' },
  { key: 'Land Freeze Notice', label: 'Freeze (s.11(4))' },
  { key: 'Declaration', label: 'Declaration (s.19)' },
  { key: 'R&R Scheme Approval', label: 'R&R Scheme (s.17/19)' },
  { key: 'SIA Report', label: 'SIA / SIMP' },
  { key: 'Award', label: 'Award (s.23/31)' },
  { key: 'Possession Notice', label: 'Possession (s.38)' },
];

/** Filter notices with search + type (live, incl. any demo project created this session). */
export function filterNotices({ search = '', type = 'all' } = {}) {
  const q = search.toLowerCase().trim();
  return allNotices().filter((n) => {
    const matchesSearch = !q || [
      n.projectName,
      n.type,
      n.section,
      n.description,
    ].some((s) => s.toLowerCase().includes(q));
    const matchesType = type === 'all' || n.type === type;
    return matchesSearch && matchesType;
  });
}

/** Get notice by id (live). */
export function getNotice(id) {
  return allNotices().find((n) => n.id === id) || null;
}

/** Get notices for a specific project (live). */
export function getNoticesForProject(appId) {
  return allNotices().filter((n) => n.appId === appId);
}