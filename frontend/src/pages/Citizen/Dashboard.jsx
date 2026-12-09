import { progressPercent } from '../../services/workflow';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import { useState, useEffect } from 'react';
import { getMyApplications } from '../../services/applicationService';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function Dashboard() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const { t } = useLanguage();

  useEffect(() => {
    getMyApplications().then((data) => {
      setApplications(data);
      setLoading(false);
    });
  }, []);

  const stageColor = (stageIndex) => {
    if (stageIndex >= 10) return 'bg-green-100 text-green-700';
    if (stageIndex >= 7) return 'bg-emerald-100 text-emerald-700';
    if (stageIndex >= 4) return 'bg-amber-100 text-amber-700';
    return 'bg-blue-100 text-blue-700';
  };

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <PageHeader
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        breadcrumbs={[{ label: t('nav.dashboard') }]}
        right={
          <Link to="/apply" className="btn-gov-saffron inline-flex items-center gap-2 !text-sm !py-2.5 !px-5 shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            {t('dashboard.newApplication')}
          </Link>
        }
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: t('dashboard.statTotal'), value: applications.length, icon: '📊', color: 'text-navy' },
            { label: t('dashboard.statInProgress'), value: applications.filter((a) => !a.closedAt && a.currentStage !== 'rejected').length, icon: '🔄', color: 'text-amber-600' },
            { label: t('dashboard.statCompleted'), value: applications.filter((a) => a.closedAt).length, icon: '✅', color: 'text-green' },
            { label: t('dashboard.statAvg'), value: t('dashboard.statAvgDays'), icon: '⏱️', color: 'text-blue-600' },
          ].map((stat, i) => (
            <div key={i} className="card-gov p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{stat.icon}</span>
                <span className="text-xs text-slate-500">{stat.label}</span>
              </div>
              <p className={`text-2xl font-extrabold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-10 h-10 border-3 border-navy/20 border-t-navy rounded-full animate-spin mb-4"></div>
            <p className="text-sm text-slate-500">{t('dashboard.loading')}</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="text-center py-16 card-gov">
            <div className="w-20 h-20 rounded-2xl bg-navy/5 flex items-center justify-center mx-auto mb-4">
              <svg className="w-10 h-10 text-navy/30" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-2">{t('dashboard.emptyTitle')}</h3>
            <p className="text-slate-500 text-sm mb-6 max-w-md mx-auto">{t('dashboard.emptyDesc')}</p>
            <Link to="/apply" className="btn-gov-saffron inline-flex items-center gap-2 !text-sm">
              {t('dashboard.applyNow')}
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => (
              <Link
                key={app.id}
                to={`/track/${app.id}`}
                className="card-gov p-5 group block"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-xl bg-navy/5 flex items-center justify-center text-navy shrink-0">
                      <span className="text-sm font-bold">#{app.id.slice(2, 6).toUpperCase()}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-slate-900">{t('dashboard.projectLabel')} #{app.id.slice(0, 8).toUpperCase()}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${stageColor(app.stageIndex)}`}>
                          {t(`track.stage.${app.stageIndex + 1}`)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500">
                        {app.projectName} · {t(`projectType.${app.projectType.toLowerCase()}`)} · {app.landAreaAcres} acres
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        {t('dashboard.appliedOn')} {new Date(app.appliedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    {/* Mini progress */}
                    <div className="hidden sm:block text-right">
                      <div className="text-xs text-slate-400 mb-1">{t('dashboard.stageLabel')} {app.stageIndex + 1}/11</div>
                      <div className="w-32 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-navy to-green rounded-full transition-all" style={{ width: `${progressPercent(app)}%` }} />
                      </div>
                    </div>
                    <div className="text-navy group-hover:translate-x-1 transition-transform">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}