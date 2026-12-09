import { progressPercent, readyForHandover } from '../../services/workflow';
import { useCases } from '../../services/useCases';
import CaseQueue from '../../components/stage/CaseQueue';
import { currentUser } from '../../services/workflow';
/**
 * PIA Dashboard — Project Implementing Agency
 * Apne projects ke liye land availability, acquisition progress, possession readiness.
 */
import { Link } from 'react-router-dom';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconSend, IconRefresh, IconCheckCircle, IconLayers, IconPlus } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';



export default function PIADashboard() {
  const user = currentUser();
  const { t } = useLanguage();
  // PIA sees their own submitted projects (live, includes any demo project created this session)
  const myProjects = useCases();
  const possession = myProjects.map(app => ({id: app.id, total: app.landAreaAcres,
    ready: app.closedAt ? app.landAreaAcres : 0, acquired: app.closedAt ? app.landAreaAcres : 0}));

  const readyForPossession = myProjects.filter(readyForHandover).length;

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('piaDashboard.title')}
        subtitle={`${user.org} · ${user.name}`}
        breadcrumbs={[{ label: t('piaDashboard.breadcrumb') }]}
        right={
          <Link to="/apply" className="btn-gov-saffron inline-flex items-center gap-2 !text-sm !py-2.5 !px-5">
            <IconPlus size={16} />
            {t('piaDashboard.newRequirement')}
          </Link>
        }
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        <CaseQueue />
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('piaDashboard.kpi.proposals')} value={myProjects.length} icon={<IconSend size={18} />} tone="navy" />
          <KpiCard label={t('piaDashboard.kpi.underProcess')} value={myProjects.filter(p => !p.closedAt && p.currentStage !== 'rejected').length} icon={<IconRefresh size={18} />} tone="amber" />
          <KpiCard label={t('piaDashboard.kpi.readyForPossession')} value={readyForPossession} icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('piaDashboard.kpi.totalLandNeeded')} value={`${myProjects.reduce((s, p) => s + p.landAreaAcres, 0).toFixed(0)} ac`} icon={<IconLayers size={18} />} tone="purple" />
        </div>

        {/* Project Progress Table */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">{t('piaDashboard.acquisitionStatus')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-5 py-3">{t('piaDashboard.table.project')}</th>
                  <th className="text-left px-5 py-3">{t('piaDashboard.table.type')}</th>
                  <th className="text-left px-5 py-3">{t('piaDashboard.table.district')}</th>
                  <th className="text-left px-5 py-3">{t('piaDashboard.table.area')}</th>
                  <th className="text-left px-5 py-3">{t('piaDashboard.table.stage')}</th>
                  <th className="text-left px-5 py-3">{t('piaDashboard.table.progress')}</th>
                  <th className="text-right px-5 py-3">{t('piaDashboard.table.track')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myProjects.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3">
                      <p className="text-xs font-bold text-navy">#{p.id.slice(0,8).toUpperCase()}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{p.projectName}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs capitalize">{t(`projectType.${p.projectType.toLowerCase()}`)}</span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{p.district}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">{p.landAreaAcres}</td>
                    <td className="px-5 py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${p.closedAt ? 'bg-green/10 text-green' : 'bg-blue-50 text-blue-700'}`}>
                        {p.closedAt ? t('common.completed') : p.currentStage === 'rejected' ? t('work.rejected') : t(`track.stage.${p.stageIndex + 1}`)}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-navy to-green rounded-full" style={{ width: `${progressPercent(p)}%` }} />
                        </div>
                        <span className="text-[10px] text-slate-500">{p.stageIndex + 1}/11</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/officer/cases/${p.id}`} className="text-navy text-xs font-semibold hover:underline">{t('piaDashboard.table.track')}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Possession Readiness */}
        <div className="card-gov p-6">
          <SectionHeader title={t('piaDashboard.possessionReadiness')} accent="green" />
          <div className="space-y-4">
            {possession.map((ps, i) => {
              const proj = myProjects.find(p => p.id === ps.id);
              const pct = Math.round((ps.acquired / ps.total) * 100);
              const ready = readyForHandover(proj);
              return (
                <div key={i} className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="text-sm font-bold text-slate-800">{proj?.projectName || ps.id}</p>
                      <p className="text-xs text-slate-400">{proj?.district}, {proj?.state}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${ready ? 'bg-green/10 text-green' : 'bg-amber-100 text-amber-700'}`}>
                      {proj.closedAt ? t('common.completed') : proj.currentStage === 'rejected' ? t('work.rejected') : ready ? t('piaDashboard.possession.ready') : t('piaDashboard.possession.inProgress')}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs text-slate-500 mb-3">
                    <div><span className="block text-slate-400">{t('piaDashboard.possession.total')}</span><strong className="text-slate-800">{ps.total} ac</strong></div>
                    <div><span className="block text-slate-400">{t('piaDashboard.possession.acquired')}</span><strong className="text-green">{ps.acquired} ac</strong></div>
                    <div><span className="block text-slate-400">{t('piaDashboard.possession.handedOver')}</span><strong className={ready ? 'text-green' : 'text-amber-600'}>{ps.ready} ac</strong></div>
                  </div>
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${ready ? 'bg-green' : 'bg-amber-400'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">{t('piaDashboard.possession.acquiredPct', { pct })}</p>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
