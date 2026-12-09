import { Link } from 'react-router-dom';
import { useCases } from '../../services/useCases';
import { grouped, overdueCases, percent } from '../../services/caseMetrics';
import { meanDays } from '../../services/caseMetrics';
import { exportCases } from '../../services/attachments';
import { currentUser } from '../../services/workflow';
/**
 * Policy Maker Dashboard — NITI Aayog / Department of Land Resources
 * National/state trends, comparative analytics, delay patterns, decision-support reports.
 */
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, Line,
} from 'recharts';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconClock, IconTrendingUp, IconScale, IconMessageSquare } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function PolicyDashboard() {
  const user = currentUser();
  const { t } = useLanguage();

  const cases = useCases();
  const delayed = overdueCases(cases);
  const trendData = grouped(cases,a=>a.appliedAt.slice(0,4)).sort(([a],[b])=>a.localeCompare(b)).map(([year,rows])=>({year,proposals:rows.length,completed:rows.filter(a=>a.closedAt).length,avgDays:meanDays(rows)}));
  const stateComparison = grouped(cases,a=>a.state).map(([state,rows])=>{
    const escalations = delayed.filter(d=>d.state===state).length;
    return {state,avgDays:meanDays(rows),compliance:percent(rows.length-escalations,rows.length),escalations};
  });
  const delayPatterns = grouped(delayed,d=>d.stageIndex).map(([stage,rows])=>({stageKey:'track.stage.'+(stage+1),avgDelay:Math.round(rows.reduce((n,d)=>n+d.days,0)/rows.length),frequency:percent(rows.length,cases.length)}));
  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('policyDashboard.title')}
        subtitle={`${user.org} · ${user.name}`}
        breadcrumbs={[{ label: t('policyDashboard.breadcrumb') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* High-level KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('policyDashboard.kpi.avgTime')} value={(meanDays(cases) ?? '—') + ' d'} icon={<IconClock size={18} />} tone="navy" />
          <KpiCard label={t('policyDashboard.kpi.compliance')} value={percent(cases.length-delayed.length,cases.length)+'%'} icon={<IconTrendingUp size={18} />} tone="green" />
          <KpiCard label={t('policyDashboard.kpi.objectionRate')} value={percent(cases.filter(a=>a.grievances.some(g=>g.typeKey==='objection')).length,cases.length)+'%'} icon={<IconScale size={18} />} tone="amber" />
          <KpiCard label={t('policyDashboard.kpi.disputed')} value={percent(cases.filter(a=>a.grievances.some(g=>g.status!=='resolved')).length,cases.length)+'%'} icon={<IconMessageSquare size={18} />} tone="red" />
        </div>

        {/* 5-Year Trend */}
        <div className="card-gov p-6">
          <SectionHeader title={t('policyDashboard.trendTitle')} accent="saffron" className="mb-5" />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 5, right: 30, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#0B2545" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#0B2545" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#138808" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#138808" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left"  tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area yAxisId="left"  type="monotone" dataKey="proposals"  name={t('policyDashboard.chart.proposals')}  stroke="#0B2545" strokeWidth={2} fill="url(#gP)" />
                <Area yAxisId="left"  type="monotone" dataKey="completed"  name={t('policyDashboard.chart.completed')}  stroke="#138808" strokeWidth={2} fill="url(#gC)" />
                <Line yAxisId="right" type="monotone" dataKey="avgDays"    name={t('policyDashboard.chart.avgDays')}   stroke="#FF9933" strokeWidth={2} dot={{ r: 4 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* State Comparison */}
          <div className="card-gov p-6">
            <SectionHeader title={t('policyDashboard.stateTitle')} accent="navy" className="mb-4" />
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stateComparison} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="state" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="avgDays"    name={t('policyDashboard.stateChart.avgDays')}      fill="#0B2545" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="compliance" name={t('policyDashboard.stateChart.compliance')}  fill="#138808" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 space-y-1">
              {stateComparison.sort((a, b) => b.escalations - a.escalations).slice(0, 3).map((s) => (
                <div key={s.state} className="flex justify-between text-xs text-slate-600">
                  <span>{s.state} — {s.escalations} {t('policyDashboard.escalations')}</span>
                  <span className={s.compliance < 75 ? 'text-red-600 font-bold' : 'text-green font-semibold'}>{s.compliance}% {t('policyDashboard.compliant')}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Delay Pattern Analysis */}
          <div className="card-gov p-6">
            <SectionHeader title={t('policyDashboard.delayTitle')} accent="red" className="mb-4" />
            <div className="space-y-4">
              {delayPatterns.map((d, i) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-600 font-medium">{t(d.stageKey)}</span>
                    <div className="flex gap-3">
                      <span className="text-red-600 font-bold">+{d.avgDelay}d {t('policyDashboard.avg')}</span>
                      <span className="text-slate-400">{d.frequency}% {t('policyDashboard.ofCases')}</span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-amber-400 to-red-500 rounded-full"
                      style={{ width: `${d.frequency}%` }} />
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>

        {/* Decision-Support Reports */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">{t('policyDashboard.reportsTitle')}</h2>
          </div>
          <div className="divide-y divide-slate-100">
            <div className="p-5 flex flex-wrap gap-4"><button className="btn-gov-primary" onClick={()=>exportCases(cases)}>{t('work.export')}</button><Link to="/reports" className="text-navy underline">{t('nav.reports')}</Link></div>
          </div>
        </div>

      </div>
    </div>
  );
}
