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
import { IconClock, IconTrendingUp, IconScale, IconMessageSquare, IconFileText, IconBulb } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const trendData = [
  { year: '2022', proposals: 1240, completed: 980,  avgDays: 42 },
  { year: '2023', proposals: 1580, completed: 1290, avgDays: 38 },
  { year: '2024', proposals: 1820, completed: 1560, avgDays: 34 },
  { year: '2025', proposals: 2100, completed: 1840, avgDays: 29 },
  { year: '2026', proposals: 2184, completed: 1642, avgDays: 26 },
];

const stateComparison = [
  { state: 'MP',  avgDays: 26, compliance: 88, escalations: 3  },
  { state: 'KA',  avgDays: 21, compliance: 92, escalations: 1  },
  { state: 'MH',  avgDays: 24, compliance: 90, escalations: 2  },
  { state: 'RJ',  avgDays: 31, compliance: 78, escalations: 5  },
  { state: 'UP',  avgDays: 38, compliance: 64, escalations: 11 },
  { state: 'AP',  avgDays: 28, compliance: 84, escalations: 4  },
];

const delayPatterns = [
  { stageKey: 'policyDashboard.delay.stages.objections',   avgDelay: 12, frequency: 68 },
  { stageKey: 'policyDashboard.delay.stages.enquiry',      avgDelay: 8,  frequency: 52 },
  { stageKey: 'policyDashboard.delay.stages.award',        avgDelay: 6,  frequency: 44 },
  { stageKey: 'policyDashboard.delay.stages.sia',          avgDelay: 5,  frequency: 38 },
  { stageKey: 'policyDashboard.delay.stages.payment',      avgDelay: 4,  frequency: 29 },
];

const REPORTS = [
  { titleKey: 'policyDashboard.reports.r1', typeKey: 'quarterly', date: 'Sep 1, 2026',  status: 'ready' },
  { titleKey: 'policyDashboard.reports.r2', typeKey: 'analytics', date: 'Aug 28, 2026', status: 'ready' },
  { titleKey: 'policyDashboard.reports.r3', typeKey: 'research',  date: 'Aug 20, 2026', status: 'ready' },
  { titleKey: 'policyDashboard.reports.r4', typeKey: 'policy',    date: 'Aug 15, 2026', status: 'draft' },
];

export default function PolicyDashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { t } = useLanguage();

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
          <KpiCard label={t('policyDashboard.kpi.avgTime')} value="26 days" icon={<IconClock size={18} />} tone="navy" sub={t('policyDashboard.kpi.avgTimeSub')} />
          <KpiCard label={t('policyDashboard.kpi.compliance')} value="82%" icon={<IconTrendingUp size={18} />} tone="green" sub={t('policyDashboard.kpi.complianceSub')} />
          <KpiCard label={t('policyDashboard.kpi.objectionRate')} value="17.7%" icon={<IconScale size={18} />} tone="amber" sub={t('policyDashboard.kpi.objectionSub')} />
          <KpiCard label={t('policyDashboard.kpi.disputed')} value="4.2%" icon={<IconMessageSquare size={18} />} tone="red" sub={t('policyDashboard.kpi.disputedSub')} />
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
            <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-100">
              <p className="text-xs text-amber-800 font-semibold flex items-center gap-1.5"><IconBulb size={14} /> {t('policyDashboard.insight')}</p>
              <p className="text-xs text-amber-700 mt-1">
                {t('policyDashboard.insightText')}
              </p>
            </div>
          </div>
        </div>

        {/* Decision-Support Reports */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">{t('policyDashboard.reportsTitle')}</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {REPORTS.map((r, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 text-navy"><IconFileText size={20} /></span>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{t(r.titleKey)}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-navy/5 text-navy text-[10px] font-medium">{t(`policyDashboard.reportType.${r.typeKey}`)}</span>
                      <span className="text-[10px] text-slate-400">{r.date}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 ml-4">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.status === 'ready' ? 'bg-green/10 text-green' : 'bg-amber-100 text-amber-700'}`}>
                    {r.status === 'ready' ? t('policyDashboard.published') : t('policyDashboard.draft')}
                  </span>
                  <button className="text-xs text-navy font-semibold hover:underline">
                    {r.status === 'ready' ? t('policyDashboard.download') : t('policyDashboard.review')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
