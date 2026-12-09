import { Link } from 'react-router-dom';
import { useCases } from '../../services/useCases';
import { grouped, overdueCases, percent } from '../../services/caseMetrics';
import CaseQueue from '../../components/stage/CaseQueue';
import { currentUser, isOpen } from '../../services/workflow';
/**
 * State Dashboard — State Government (Revenue Department)
 * Districts compare karo, progress monitor karo, bottlenecks aur escalations.
 */
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconBarChart, IconCheckCircle, IconRefresh, IconAlertTriangle } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function StateDashboard() {
  const user = currentUser();
  const { t } = useLanguage();

  const cases = useCases();
  const escalations = overdueCases(cases);
  const districtData = grouped(cases,a => a.district).map(([district,rows]) => ({
    district, total:rows.length, completed:rows.filter(a => a.closedAt).length, pending:rows.filter(isOpen).length,
    delayed:escalations.filter(e => e.district === district).length }));
  const bottlenecks = grouped(escalations,e => e.stage).map(([stage,rows]) => ({stage,cases:rows.length,avgDelay:Math.round(rows.reduce((n,e) => n+e.days,0)/rows.length) + ' d'}));
  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('stateDashboard.title')}
        subtitle={`${user.org} · ${user.state}`}
        breadcrumbs={[{ label: t('stateDashboard.breadcrumb') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        <CaseQueue />
        {/* State KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('stateDashboard.kpi.totalProjects')} value={cases.length} icon={<IconBarChart size={18} />} tone="navy" />
          <KpiCard label={t('stateDashboard.kpi.completed')} value={cases.filter(a => a.closedAt).length} icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('stateDashboard.kpi.inProgress')} value={cases.filter(isOpen).length} icon={<IconRefresh size={18} />} tone="amber" />
          <KpiCard label={t('stateDashboard.kpi.escalations')} value={escalations.length} icon={<IconAlertTriangle size={18} />} tone="red" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* District-wise Bar Chart */}
          <div className="card-gov p-6">
            <SectionHeader title={t('stateDashboard.districtProgress')} accent="saffron" className="mb-5" />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="district" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="completed" name={t('stateDashboard.chart.completed')} fill="#138808" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="pending"   name={t('stateDashboard.chart.pending')}   fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bottleneck Analysis */}
          <div className="card-gov p-6">
            <SectionHeader title={t('stateDashboard.bottlenecks.title')} accent="red" />
            <div className="space-y-3">
              {bottlenecks.map((b, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{b.stage}</p>
                    <p className="text-xs text-slate-400">{t('stateDashboard.bottlenecks.casesStuck', { n: b.cases })}</p>
                  </div>
                  <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                    {t('stateDashboard.bottlenecks.avg', { delay: b.avgDelay })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Escalations */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t('stateDashboard.escalation.title')}</h2>
            <span className="text-xs text-red-600 font-semibold">{t('stateDashboard.escalation.active', { n: escalations.length })}</span>
          </div>
          <div className="divide-y divide-slate-100">
            {escalations.map((e) => (
              <div key={e.id} className="flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className={`w-2.5 h-2.5 rounded-full ${e.severity === 'critical' ? 'bg-red-600' : e.severity === 'high' ? 'bg-orange-500' : 'bg-amber-400'}`} />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{e.case}</p>
                    <p className="text-xs text-slate-400">{t('stateDashboard.escalation.stuckAt', { stage: e.stage })}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={`text-sm font-bold ${e.severity === 'critical' ? 'text-red-600' : 'text-amber-600'}`}>{t('stateDashboard.escalation.daysDelayed', { n: e.days })}</p>
                  <Link to={`/officer/cases/${e.id}`} className="text-xs text-navy font-semibold hover:underline mt-1">{t('stateDashboard.escalation.intervene')}</Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SLA Compliance Table */}
        <div className="card-gov p-6">
          <SectionHeader title={t('stateDashboard.slaTitle')} accent="green" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="text-left px-4 py-2">{t('stateDashboard.sla.district')}</th>
                  <th className="text-left px-4 py-2">{t('stateDashboard.sla.total')}</th>
                  <th className="text-left px-4 py-2">{t('stateDashboard.sla.onTime')}</th>
                  <th className="text-left px-4 py-2">{t('stateDashboard.sla.delayed')}</th>
                  <th className="text-left px-4 py-2">{t('stateDashboard.sla.compliance')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {districtData.map((d) => {
                  const pct = percent(d.total-d.delayed,d.total);
                  return (
                    <tr key={d.district} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-medium text-slate-800"><Link className="text-navy underline" to={`/reports?state=${user.state}&district=${encodeURIComponent(d.district)}`}>{d.district}</Link></td>
                      <td className="px-4 py-3 text-slate-600">{d.total}</td>
                      <td className="px-4 py-3 text-green font-semibold">{d.total-d.delayed}</td>
                      <td className="px-4 py-3 text-red-500 font-semibold">{d.delayed}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-green rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs font-bold text-slate-700">{pct}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  );
}
