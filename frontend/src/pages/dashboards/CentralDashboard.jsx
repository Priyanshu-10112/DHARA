/**
 * Central Dashboard — Central Ministry / Department
 * National-level KPIs, state-wise progress, major delays, overall monitoring.
 * (Existing AdminDashboard is re-used + extended for Central Ministry context)
 */
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell,
} from 'recharts';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import {
  IconBarChart, IconCheckCircle, IconRefresh, IconAlertTriangle,
  IconMap, IconLayers, IconUsers, IconRupee,
} from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const volumeData = [
  { month: 'Apr', filed: 420, completed: 380 },
  { month: 'May', filed: 510, completed: 445 },
  { month: 'Jun', filed: 470, completed: 420 },
  { month: 'Jul', filed: 620, completed: 540 },
  { month: 'Aug', filed: 690, completed: 610 },
  { month: 'Sep', filed: 745, completed: 668 },
];

const stateData = [
  { state: 'MP',    total: 48, completed: 30, pct: 63 },
  { state: 'KA',    total: 35, completed: 28, pct: 80 },
  { state: 'MH',    total: 42, completed: 35, pct: 83 },
  { state: 'RJ',    total: 28, completed: 18, pct: 64 },
  { state: 'AP',    total: 22, completed: 15, pct: 68 },
  { state: 'UP',    total: 31, completed: 18, pct: 58 },
];

const PIE_COLORS = ['#0B2545', '#FF9933', '#138808', '#0ea5e9', '#7c3aed'];

const MAJOR_DELAYS = [
  { project: 'Delhi-Mumbai Expressway', state: 'UP', stage: 'Objections', delay: '+24d', land: '1,820 acres' },
  { project: 'Narmada Canal Phase 3',   state: 'MP', stage: 'Valuation',  delay: '+18d', land: '640 acres'  },
  { project: 'Pune Metro Extension',    state: 'MH', stage: 'Award',      delay: '+11d', land: '210 acres'  },
];

export default function CentralDashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { t } = useLanguage();

  /* Project mix — needs t() so moved inside the component */
  const projectMix = [
    { name: t('centralDashboard.projectMix.highway'), value: 38 },
    { name: t('centralDashboard.projectMix.railway'), value: 22 },
    { name: t('centralDashboard.projectMix.irrigation'), value: 18 },
    { name: t('centralDashboard.projectMix.industrial'), value: 14 },
    { name: t('centralDashboard.projectMix.renewable'), value: 8 },
  ];

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('centralDashboard.title')}
        subtitle={`${user.org} · ${t('centralDashboard.subtitle')}`}
        breadcrumbs={[{ label: t('centralDashboard.breadcrumb') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* National KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('centralDashboard.kpi.totalProjects')} value="2,184" icon={<IconBarChart size={18} />} tone="navy" />
          <KpiCard label={t('common.completed')} value="1,642" icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('common.inProgress')} value="498" icon={<IconRefresh size={18} />} tone="amber" />
          <KpiCard label={t('centralDashboard.kpi.criticalDelays')} value="44" icon={<IconAlertTriangle size={18} />} tone="red" />
          <KpiCard label={t('centralDashboard.kpi.statesCovered')} value="28" icon={<IconMap size={18} />} tone="blue" />
          <KpiCard label={t('centralDashboard.kpi.landAcquired')} value="4.2L" icon={<IconLayers size={18} />} tone="purple" />
          <KpiCard label={t('centralDashboard.kpi.familiesAffected')} value="82K" icon={<IconUsers size={18} />} tone="red" />
          <KpiCard label={t('centralDashboard.kpi.compensationReleased')} value="₹9.4K Cr" icon={<IconRupee size={18} />} tone="green" />
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* National Volume Trend */}
          <div className="card-gov p-6">
            <SectionHeader title={t('centralDashboard.chart.nationalVolume')} accent="saffron" className="mb-5" />
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={volumeData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gF" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#0B2545" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0B2545" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#138808" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#138808" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="filed"     name={t('centralDashboard.chart.filed')}     stroke="#0B2545" strokeWidth={2} fill="url(#gF)" />
                  <Area type="monotone" dataKey="completed" name={t('common.completed')} stroke="#138808" strokeWidth={2} fill="url(#gC)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Project Type Mix */}
          <div className="card-gov p-6">
            <SectionHeader title={t('centralDashboard.chart.projectTypeDistribution')} accent="green" className="mb-5" />
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={projectMix} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                    {projectMix.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} formatter={(v) => [`${v}%`, t('centralDashboard.chart.share')]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* State Comparison */}
        <div className="card-gov p-6">
          <SectionHeader title={t('centralDashboard.stateComparison')} accent="navy" className="mb-4" />
          <div className="space-y-3">
            {stateData.map((s) => (
              <div key={s.state} className="flex items-center gap-4">
                <span className="text-xs font-bold text-slate-600 w-8 shrink-0">{s.state}</span>
                <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-navy to-saffron rounded-full" style={{ width: `${s.pct}%` }} />
                </div>
                <span className="text-xs font-bold text-slate-700 w-12 text-right">{s.pct}%</span>
                <span className="text-xs text-slate-400 w-20 text-right">{t('centralDashboard.stateComparison.done', { completed: s.completed, total: s.total })}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Major Delays */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t('centralDashboard.delays.title')}</h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-600">
              {t('centralDashboard.delays.critical', { count: MAJOR_DELAYS.length })}
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {MAJOR_DELAYS.map((d, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-4">
                <div>
                  <p className="text-sm font-semibold text-slate-800">{d.project}</p>
                  <p className="text-xs text-slate-400">{d.state} · {d.land} · {t('centralDashboard.delays.stage', { stage: d.stage })}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-red-600">{d.delay}</p>
                  <button className="text-xs text-navy font-semibold hover:underline">{t('centralDashboard.delays.escalate')}</button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
