import { useCases } from '../../services/useCases';
import CaseQueue from '../../components/stage/CaseQueue';
import { currentUser } from '../../services/workflow';
/**
 * District Dashboard — District Collector / District Administration
 * District ke saare cases, verifications, pending deadlines, escalations.
 */
import { Link } from 'react-router-dom';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconFolder, IconMail, IconScroll, IconAlertTriangle, IconSatellite, IconActivity } from '../../components/ui/Icons';
import { summarize } from '../../mock/earlyWarning';
import { useLanguage } from '../../components/i18n/LanguageProvider';



export default function DistrictDashboard() {
  const user = currentUser();
  const { t } = useLanguage();
  const cases = useCases();

  const byStage = (min, max) => cases.filter(c => c.stageIndex >= min && c.stageIndex <= max).length;

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('districtDashboard.title')}
        subtitle={`District Collector · ${user.district}, ${user.state}`}
        breadcrumbs={[{ label: t('districtDashboard.breadcrumb') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('districtDashboard.kpi.totalCases')} value={cases.length} icon={<IconFolder size={18} />} tone="navy" />
          <KpiCard label={t('districtDashboard.kpi.notificationStage')} value={byStage(3, 4)} icon={<IconMail size={18} />} tone="blue" />
          <KpiCard label={t('districtDashboard.kpi.awardPending')} value={byStage(6, 8)} icon={<IconScroll size={18} />} tone="amber" />
          <KpiCard label={t('districtDashboard.kpi.escalations')} value={cases.reduce((n,c) => n + c.interventions.length, 0)} icon={<IconAlertTriangle size={18} />} tone="red" />
        </div>

        {/* Early Warning strip — v5 Part D */}
        <Link to="/early-warning"
          className="card-gov p-5 flex items-center gap-4 hover:border-navy/40 transition group">
          <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white transition-colors">
            <IconActivity size={22} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-slate-900">{t('districtDashboard.ew.title')}</p>
            <p className="text-xs text-slate-500">{t('districtDashboard.ew.desc')}</p>
            {(() => {
              const s = summarize(cases);
              return (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-green/10 text-green">{s.on_track} {t('districtDashboard.ew.onTrack')}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-700">{s.attention} {t('districtDashboard.ew.attention')}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-700">{s.likely_delay} {t('districtDashboard.ew.likelyDelay')}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-500/10 text-red-600">{s.overdue} {t('districtDashboard.ew.overdue')}</span>
                </div>
              );
            })()}
          </div>
          <span className="text-navy text-xs font-semibold group-hover:translate-x-1 transition-transform">{t('districtDashboard.ew.open')}</span>
        </Link>

        {/* Field verification review — v4 Part C (District Collector reviews uploaded evidence) */}
        <Link to="/field"
          className="card-gov p-5 flex items-center gap-4 hover:border-navy/40 transition group">
          <div className="w-11 h-11 rounded-xl bg-navy/10 text-navy flex items-center justify-center group-hover:bg-navy group-hover:text-white transition-colors">
            <IconSatellite size={22} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-slate-900">{t('districtDashboard.field.title')}</p>
            <p className="text-xs text-slate-500">{t('districtDashboard.field.desc')}</p>
          </div>
          <span className="text-navy text-xs font-semibold group-hover:translate-x-1 transition-transform">{t('districtDashboard.ew.open')}</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Pending Actions */}
          <div className="lg:col-span-2 card-gov overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">{t('districtDashboard.pending.title')}</h2>
            </div>
            <div className="divide-y divide-slate-100">
              <CaseQueue />
            </div>
          </div>

          {/* LAO Workload */}
          <div className="card-gov p-5">
            <SectionHeader title={t('districtDashboard.laoWorkload')} accent="saffron" />
            <div className="space-y-3">
              {[...new Set(cases.map(c => c.assignedOfficer))].map(id => {
                const assigned = cases.filter(c => c.assignedOfficer === id && !c.closedAt && c.currentStage !== 'rejected');
                return { name: id, circle: user.district, active: assigned.length, overdue: summarize(assigned).overdue };
              }).map((lao, i) => (
                <div key={i} className="rounded-lg bg-slate-50 p-3">
                  <div className="flex justify-between items-start mb-1.5">
                    <div>
                      <p className="text-xs font-bold text-slate-800">{lao.name}</p>
                      <p className="text-[10px] text-slate-400">{t('districtDashboard.circle', { name: lao.circle })}</p>
                    </div>
                    {lao.overdue > 0 && (
                      <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                        {t('districtDashboard.lao.overdue', { n: lao.overdue })}
                      </span>
                    )}
                  </div>
                  <div className="flex gap-3 text-xs text-slate-500">
                    <span>{t('districtDashboard.lao.active', { n: lao.active })}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* All Cases Table */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">{t('districtDashboard.allCases')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="text-left px-5 py-3">{t('districtDashboard.table.case')}</th>
                  <th className="text-left px-5 py-3">{t('districtDashboard.table.project')}</th>
                  <th className="text-left px-5 py-3">{t('districtDashboard.table.stage')}</th>
                  <th className="text-left px-5 py-3">{t('districtDashboard.table.area')}</th>
                  <th className="text-left px-5 py-3">{t('districtDashboard.table.applied')}</th>
                  <th className="text-right px-5 py-3">{t('districtDashboard.table.action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cases.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/50">
                    <td className="px-5 py-3 font-bold text-navy text-xs">#{c.id.slice(0,8).toUpperCase()}</td>
                    <td className="px-5 py-3">
                      <p className="text-slate-800 font-medium text-xs">{c.projectName}</p>
                      <p className="text-slate-400 text-[10px] capitalize">{t(`projectType.${c.projectType.toLowerCase()}`)}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700">
                        {t(`track.stage.${c.stageIndex + 1}`)}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{c.landAreaAcres} ac</td>
                    <td className="px-5 py-3 text-[10px] text-slate-500">{new Date(c.appliedAt).toLocaleDateString('en-IN')}</td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/officer/cases/${c.id}`} className="text-navy text-xs font-semibold hover:underline">{t('districtDashboard.table.review')}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
