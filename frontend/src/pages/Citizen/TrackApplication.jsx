import { progressPercent } from '../../services/workflow';
import { currentUser } from '../../services/workflow';
import { useParams, Link, useLocation } from 'react-router-dom';
import { useCases } from '../../services/useCases';
import { canViewCase } from '../../services/workflow';
import { MOCK_STAGES } from '../../mock/stages';
import { ROLE_DASHBOARD } from '../../mock/users';
import { pendingGateForAdvance } from '../../mock/complianceGates';
import { districtForProject, ulpinForApp } from '../../mock/parcelProjects';
import { noticesForApp, NOTICE_TYPE_KEY } from '../../mock/notifications';
import ActivityLog from '../../components/ui/ActivityLog';
import ComplianceGates from '../../components/ui/ComplianceGates';
import PageHeader from '../../components/ui/PageHeader';
import { IconCheck, IconLock, IconMapPin, IconFileText, IconCoins, IconGavel, IconScroll, IconMail, IconRuler, IconSearch, IconCheckCircle, IconBuilding2, IconFactory } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const STAGE_ICONS = [
  <IconFactory size={16} key="s1" />,      // Project Initiation
  <IconMapPin size={16} key="s2" />,       // Land ID & Survey
  <IconFileText size={16} key="s3" />,     // SIA & Public Hearing
  <IconMail size={16} key="s4" />,         // Statutory Notifications
  <IconGavel size={16} key="s5" />,        // Objections & Hearing
  <IconRuler size={16} key="s6" />,        // Declaration & Measurement
  <IconSearch size={16} key="s7" />,       // Enquiry & Valuation
  <IconScroll size={16} key="s8" />,       // Award & Compensation
  <IconCoins size={16} key="s9" />,        // Payment Disbursement
  <IconBuilding2 size={16} key="s10" />,   // R&R Implementation
  <IconCheckCircle size={16} key="s11" />, // Possession & Execution
];

export default function TrackApplication() {
  const { id } = useParams();
  const location = useLocation();
  const app = useCases(false).find(a => a.id === id);
  const { t } = useLanguage();
  if (!app) return <div className="p-6 text-center text-slate-500">{t('track.detail.notFound')}</div>;

  const home = ROLE_DASHBOARD[currentUser().role] || '/';
  const dueGates = !app.closedAt && app.currentStage !== 'rejected' && pendingGateForAdvance(app);
  const tab = location.pathname.endsWith('/compensation') ? 'compensation' : 'track';

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('track.detail.title', { id: id.slice(0, 8).toUpperCase() })}
        subtitle={
          <>
            {app.district}, {app.state} · {t('track.detail.submitted', { date: new Date(app.appliedAt).toLocaleDateString() })}
            {' · '}
            <Link to={`/map?state=${app.state}&city=${app.districtCode || districtForProject(app.id).city}`}
              className="text-navy hover:underline font-semibold">
              <IconMapPin size={14} className="inline-block align-middle" /> {t('track.detail.viewOnMap')}
            </Link>
            {app.alignment && (
              <>
                {' · '}
                <Link to={`/map?state=${app.state}&city=${app.districtCode}&align=${app.id}`}
                  className="text-saffron-dark hover:underline font-semibold">
                  <IconMapPin size={14} className="inline-block align-middle" /> {t('track.detail.viewAlignment')}
                </Link>
              </>
            )}
          </>
        }
        breadcrumbs={[{ label: home === '/' ? t('nav.home') : t('nav.dashboard'), to: home }, { label: `#${id.slice(0, 8).toUpperCase()}` }]}
        right={
          <div className="flex flex-wrap gap-1.5">
            {canViewCase(currentUser(), app) && <Link className="btn-gov-primary" to={`/officer/cases/${app.id}`}>{t('work.open')}</Link>}
            {app.currentStage === 'rejected' && <span>{t('work.rejected')}</span>}
            <Link to={`/track/${app.id}/compensation`} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'compensation' ? 'bg-navy text-white shadow' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}>
              <IconCoins size={14} /> {t('track.detail.compensation')}
            </Link>
            <Link to={`/grievances/${app.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors bg-white text-slate-600 border border-slate-200 hover:bg-slate-100">
              <IconGavel size={14} /> {t('track.detail.grievances')}
            </Link>
          </div>
        }
      />

      <div className="p-6 max-w-6xl mx-auto">

      {/* Progress Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-slate-700">{t('track.detail.overallProgress')}</span>
          <span className="text-sm font-semibold text-brand-600">{t('track.detail.stagesOf', { n: app.stageIndex + 1 })}</span>
        </div>
        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-brand-500 to-green-500 rounded-full transition-all duration-500"
               style={{ width: `${progressPercent(app)}%` }} />
        </div>
      </div>

      {/* Compliance watchlist callout */}
      {dueGates && (
        <div className="bg-brand-50 border border-brand-200 rounded-xl px-4 py-3 mb-6 text-sm flex items-center gap-2">
          <span><IconLock size={14} /></span>
          <span className="text-brand-700">
            {t('track.detail.complianceDue')}
          </span>
        </div>
      )}

      {/* Alignment card */}
      {app.alignment && (
        <div className="bg-gradient-to-r from-saffron/10 to-orange-500/5 border border-saffron/30 rounded-xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-saffron/15 flex items-center justify-center text-xl shrink-0">🗺️</span>
            <div>
              <p className="text-sm font-bold text-slate-900">
                {t('track.detail.alignmentUploaded')}: <span className="text-saffron-dark">{app.alignment.filename}</span>
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('track.detail.alignmentHint')}
              </p>
            </div>
          </div>
          <Link
            to={`/map?state=${app.state}&city=${app.districtCode}&align=${app.id}`}
            className="btn-gov-saffron inline-flex items-center justify-center gap-2 !text-sm !py-2.5 shrink-0"
          >
            <IconMapPin size={15} /> {t('track.detail.viewAlignmentOnMap')}
          </Link>
        </div>
      )}

      {/* Stage Timeline */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-6">{t('track.detail.workflowTitle')}</h2>
        <div className="relative">
          {MOCK_STAGES.map((stage, i) => {
            const isCompleted = !!app.closedAt || i < app.stageIndex;
            const isCurrent = !app.closedAt && app.currentStage !== 'rejected' && i === app.stageIndex;
            const isFuture = i > app.stageIndex;

            return (
              <div key={i} className="relative flex gap-4 pb-8 last:pb-0">
                {/* Connector line */}
                {i < MOCK_STAGES.length - 1 && (
                  <div className={`absolute left-5 top-10 w-0.5 h-full ${isCompleted ? 'bg-green-400' : 'bg-slate-200'}`} />
                )}

                {/* Stage circle */}
                <div className={`relative z-10 w-10 h-10 rounded-full flex items-center justify-center text-sm shrink-0 ${
                  isCompleted ? 'bg-green-100 text-green-700 border-2 border-green-400'
                  : isCurrent ? 'bg-brand-100 text-brand-700 border-2 border-brand-500 ring-4 ring-brand-50'
                  : 'bg-slate-100 text-slate-400 border-2 border-slate-200'
                }`}>
                  {isCompleted ? <IconCheck size={14} /> : STAGE_ICONS[i]}
                </div>

                {/* Stage content */}
                <div className="flex-1 pt-1">
                  <div className="flex items-center gap-2">
                    <h3 className={`text-sm font-semibold ${isCurrent ? 'text-brand-700' : isFuture ? 'text-slate-400' : 'text-slate-700'}`}>
                      {t(`track.stage.${i + 1}`)}
                    </h3>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-brand-100 text-brand-700">{t('track.detail.current')}</span>
                    )}
                    {isCompleted && (
                      <span className="text-xs text-green-600">{t('track.detail.done')}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{t(`track.stage.${i + 1}.desc`)}</p>
                  {/* NOTE: SLA hours and officer assignment are internal workflow data.
                      They are intentionally NOT shown on the public tracking page. */}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Published notices + possession status */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Possession status card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <IconCheck size={14} className="text-green" /> {t('track.detail.possession.title')}
          </h3>
          <div className="mt-3 flex items-center gap-3">
            <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl ${
              app.closedAt ? 'bg-green/10' : 'bg-amber-100'
            }`}>
              {app.closedAt ? <IconCheckCircle size={22} /> : <IconMapPin size={22} />}
            </span>
            <div>
              <p className={`text-sm font-bold ${app.closedAt ? 'text-green' : 'text-amber-700'}`}>
                {app.closedAt ? t('track.detail.possession.taken') : t('track.detail.possession.notTaken')}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {app.closedAt
                  ? t('track.detail.possession.takenDesc')
                  : app.stageIndex >= 7
                    ? t('track.detail.possession.afterComp')
                    : t('track.detail.possession.stageOnly')}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-3 border-t border-slate-100 pt-3">
            ULPIN: <b className="text-slate-600">{ulpinForApp(app)}</b>
          </p>
        </div>

        {/* Published notices */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <IconMail size={14} className="text-saffron" /> {t('track.detail.publishedNotices', { n: noticesForApp(app).length })}
            </h3>
            <Link to="/notifications" className="text-xs font-bold text-brand-600 hover:underline">{t('track.detail.allNotices')}</Link>
          </div>
          {noticesForApp(app).length === 0 ? (
            <p className="text-xs text-slate-500 mt-3">{t('track.detail.noNotices')}</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {noticesForApp(app).map((n) => (
                <li key={n.id} className="flex items-center gap-2 text-xs">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                    n.type.includes('Freeze') ? 'bg-slate-800 text-white'
                      : n.type.includes('Declaration') ? 'bg-amber-100 text-amber-700'
                      : n.type.includes('R&R') ? 'bg-purple-100 text-purple-700'
                      : n.type.includes('SIA') ? 'bg-green-100 text-green-700'
                      : n.type.includes('Award') ? 'bg-orange-100 text-orange-700'
                      : n.type.includes('Possession') ? 'bg-slate-100 text-slate-600'
                      : 'bg-brand-100 text-brand-700'
                  }`}>
                    {t(`notifications.type.${NOTICE_TYPE_KEY[n.type] || ''}`)}
                  </span>
                  <span className="text-slate-500">{n.section}</span>
                  {n.pdfUrl && (
                    <a
                      href={n.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] font-bold text-brand-700 hover:underline shrink-0"
                    >
                      PDF ↗
                    </a>
                  )}
                  <span className="ml-auto text-slate-400">{new Date(n.date).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Compliance Gates (read-only for citizen) */}
      <div id="compliance" className="mt-6">
        <ComplianceGates app={app} />
      </div>

      {/* Dynamic Activity Log */}
      <div className="mt-6">
        <ActivityLog entries={app.activity.filter(e => e.stage !== 'Manual update' || e.publicMilestone)} />
      </div>
      </div>
    </div>
  );
}