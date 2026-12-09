/**
 * Notifications & Documents — Public page (v4 Part A #4)
 * All published notices: Preliminary, Declarations, Awards, SIA reports,
 * R&R schemes. Filter by type + search, link back to projects.
 */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { NOTICE_TYPES, NOTICE_TYPE_KEY, NOTICE_STATUS_KEY, allNotices, filterNotices } from '../mock/notifications';
import PageHeader from '../components/ui/PageHeader';
import { USE_APPLICATION_API } from '../config/env';
import PublicNotices from './PublicNotices';
import { useLanguage } from '../components/i18n/LanguageProvider';
import { DEMO_ID, getDemoSelectedParcel } from '../mock/demoScenario';

const TYPE_BADGE = {
  'Preliminary Notification': 'bg-brand-100 text-brand-700',
  'Land Freeze Notice': 'bg-slate-800 text-white',
  Declaration: 'bg-amber-100 text-amber-700',
  'R&R Scheme Approval': 'bg-purple-100 text-purple-700',
  'SIA Report': 'bg-green-100 text-green-700',
  Award: 'bg-orange-100 text-orange-700',
  'Possession Notice': 'bg-slate-100 text-slate-600',
};

export default function NotificationsPage() {
  const [params] = useSearchParams();
  return USE_APPLICATION_API && params.get('landowner') !== DEMO_ID
    ? <PublicNotices /> : <MockNotificationsPage />;
}

function MockNotificationsPage() {
  const { t } = useLanguage();
  const [activeType, setActiveType] = useState('all');
  const [query, setQuery] = useState('');
  const [params] = useSearchParams();

  // Affected-person demo mode: the header "Affected Person" pill opens the
  // Notices page with ?landowner=DEMO_ID, which surfaces a personal notice
  // that the landowner's own parcel sits inside the acquisition corridor.
  const landownerMode = params.get('landowner') === DEMO_ID;
  const landownerParcel = getDemoSelectedParcel();

  // Public view: only show Published, Approved, or Executed notices.
  // Drafts and internal notices must not appear publicly.
  // TODO (Backend): Filter by publication status server-side.
  const rows = filterNotices({ search: query, type: activeType })
    .filter((n) => ['Published', 'Approved', 'Executed', 'In Effect'].includes(n.status));
  const allRows = allNotices()
    .filter((n) => ['Published', 'Approved', 'Executed', 'In Effect'].includes(n.status));

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
        breadcrumbs={[{ label: t('notifications.title') }]}
      />

      {/* Filters */}
      <div className="px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-wrap gap-2">
          {NOTICE_TYPES.map((nt) => (
            <button
              key={nt.key}
              onClick={() => setActiveType(nt.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                activeType === nt.key
                  ? 'bg-navy text-white shadow-md'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t(`notifications.filter.${nt.key === 'all' ? 'all' : NOTICE_TYPE_KEY[nt.key] || ''}`)}
              <span className={`ml-1.5 text-[10px] ${activeType === nt.key ? 'text-white/60' : 'text-slate-400'}`}>
                {nt.key === 'all' ? allRows.length : allRows.filter((n) => n.type === nt.key).length}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 flex-1 max-w-md">
            <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('notifications.searchPlaceholder')}
              className="w-full text-sm outline-none"
            />
            {query && (
              <button onClick={() => setQuery('')} className="text-slate-400 hover:text-slate-600 text-xs">
                {t('notifications.clear')}
              </button>
            )}
          </div>
          <span className="text-xs text-slate-500">{t('notifications.count', { n: rows.length })}</span>
        </div>
        {landownerMode && (
          <div className="mt-4 rounded-2xl border border-saffron/40 bg-gradient-to-r from-saffron/15 to-orange-500/10 p-5">
            <p className="text-xs font-extrabold text-saffron-dark">
              📋 {t('notifications.landowner.title') || 'Notice: Land within Acquisition Area'}
            </p>
            <p className="text-xs text-slate-600 mt-1">
              {t('notifications.landowner.desc') || 'A parcel associated with your search falls within a notified acquisition corridor.'}{' '}
              Khasra {landownerParcel?.khasra ?? 'UJJ/127'} · ULPIN {landownerParcel?.ulpin ?? '29DEMOUJJAIN127'} · {landownerParcel?.village ?? 'Ujjain Ghati'}, {landownerParcel?.district ?? 'Indore'}
            </p>
            <p className="text-[10px] text-amber-700 mt-1.5 font-medium">
              ⚠ {t('notifications.landowner.demoNote') || 'Demo data — not an official government notice.'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Link to="/map?state=MP&city=IND&align=DEMO_IND_UJJAIN_001" className="inline-flex items-center gap-1 text-xs font-bold text-navy bg-white border border-slate-200 hover:bg-slate-50 rounded-lg px-3 py-1.5">
                🗺️ {t('notifications.landowner.viewOnMap') || 'View on GIS Map'}
              </Link>
              <Link to={`/track/${DEMO_ID}`} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline">
                {t('notifications.landowner.viewProject') || 'View Acquisition Project'}
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* List */}
      <div className="px-4 sm:px-6 lg:px-8 pb-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {rows.length === 0 ? (
            <div className="card-gov p-10 text-center text-sm text-slate-500">{t('notifications.noMatch')}</div>
          ) : (
            rows.map((n) => (
              <div key={n.id} className="card-gov p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${TYPE_BADGE[n.type] || 'bg-slate-100 text-slate-600'}`}>
                        {t(`notifications.type.${NOTICE_TYPE_KEY[n.type] || ''}`)}
                      </span>
                      <span className="text-xs text-slate-400">{n.section}</span>
                      <span className="text-xs text-slate-300">·</span>
                      <span className="text-xs text-slate-500">{n.date}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          n.status === 'Published' || n.status === 'Approved' || n.status === 'Executed'
                            ? 'bg-green/10 text-green'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {t(`notifications.status.${NOTICE_STATUS_KEY[n.status] || 'published'}`)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-2">{n.projectName}</p>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{n.descKey ? t(n.descKey, n.descVars) : n.description}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <Link to={`/track/${n.appId}`} className="text-xs font-bold text-brand-600 hover:underline">
                        {t('notifications.viewProject')}
                      </Link>
                      <span className="text-slate-200">|</span>
                      {n.pdfUrl ? (
                        <a
                          href={n.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                          </svg>
                          {t('notifications.openGazette')}
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                          </svg>
                          {t('notifications.pending')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 text-right text-xs">
                    <p className="text-slate-400">{t('notifications.project')}</p>
                    <p className="font-bold text-slate-700">{n.appId.slice(0, 8).toUpperCase()}</p>
                    <p className="text-[10px] text-slate-400 mt-2">
                      {n.district ?? ''}, {n.state ?? ''}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-4">
          <div className="card-gov p-5 bg-navy text-white border-navy">
            <h3 className="text-sm font-bold mb-2 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-saffron" /> {t('notifications.refDocs')}
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="/docs/larr-act-2013.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-2 transition"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-base">📕</span>
                    <span>
                      <span className="block font-semibold">{t('notifications.refDocs.larr')}</span>
                      <span className="text-white/60 text-[10px]">{t('notifications.refDocs.larrSub')}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-saffron font-bold">PDF ↗</span>
                </a>
              </li>
              <li>
                <a
                  href="/docs/sih26016-problem-statement.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/10 hover:bg-white/20 px-3 py-2 transition"
                >
                  <span className="flex items-center gap-2">
                    <span className="text-base">📄</span>
                    <span>
                      <span className="block font-semibold">{t('notifications.refDocs.about')}</span>
                      <span className="text-white/60 text-[10px]">{t('notifications.refDocs.aboutSub')}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-saffron font-bold">PDF ↗</span>
                </a>
              </li>
            </ul>
          </div>
          <div className="card-gov p-5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-saffron" /> {t('notifications.whatPublished')}
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li>• {t('notifications.whatPublished.item1')}</li>
              <li>• {t('notifications.whatPublished.item2')}</li>
              <li>• {t('notifications.whatPublished.item3')}</li>
              <li>• {t('notifications.whatPublished.item4')}</li>
              <li>• {t('notifications.whatPublished.list')}</li>
            </ul>
          </div>
          <div className="card-gov p-5 bg-navy text-white border-navy">
            <h3 className="text-sm font-bold mb-2">{t('notifications.objection.title')}</h3>
            <p className="text-xs text-white/70 leading-relaxed">
              {t('notifications.objection.desc')}
            </p>
            <Link to="/help" className="inline-block mt-3 text-xs font-bold text-saffron hover:underline">
              {t('notifications.objection.link')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
