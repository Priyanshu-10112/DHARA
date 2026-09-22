import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { MOCK_APPLICATIONS } from '../../mock/applications';
import { MOCK_USERS } from '../../mock/users';
import {
  buildStageFunnel,
  buildVolumeData,
  buildCollectorWorkload,
  buildProjectTypeMix,
  buildStateBreakdown,
} from '../../mock/adminMetrics';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import {
  IconBarChart, IconCheckCircle, IconRefresh, IconClock,
  IconMap, IconUser, IconActivity, IconSatellite,
} from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

/* All datasets below are derived live from MOCK_APPLICATIONS (mock/adminMetrics.js). */
const PIE_COLORS = ['#1e3a8a', '#f59e0b', '#16a34a', '#0ea5e9', '#7c3aed'];

export default function AdminDashboard() {
  const { t } = useLanguage();
  const [stats] = useState(() => {
    const apps = MOCK_APPLICATIONS;
    const elapsedDays = apps.map((a) => (new Date(a.updatedAt) - new Date(a.appliedAt)) / 86400000);
    return {
      total: apps.length,
      completed: apps.filter((a) => a.stageIndex >= 10).length,
      inProgress: apps.filter((a) => a.stageIndex < 10).length,
      avgDays: elapsedDays.length ? (elapsedDays.reduce((s, d) => s + d, 0) / elapsedDays.length).toFixed(1) : 0,
      states: new Set(apps.map((a) => a.state)).size,
      officers: MOCK_USERS.filter((u) => ['lao', 'district'].includes(u.role)).length,
    };
  });

  const volumeData = buildVolumeData();
  const stageFunnel = buildStageFunnel();
  const collectorWorkload = buildCollectorWorkload();
  const projectTypeMix = buildProjectTypeMix().map((p) => ({ ...p, name: t(`projectType.${p.name.toLowerCase()}`) }));
  const stateBreakdown = buildStateBreakdown();

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <PageHeader
        title={t('adminDashboard.title')}
        subtitle={t('adminDashboard.subtitle')}
        breadcrumbs={[{ label: t('adminDashboard.breadcrumb') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <KpiCard label={t('adminDashboard.kpi.totalProjects')} value={stats.total || 0} icon={<IconBarChart size={18} />} tone="navy" />
          <KpiCard label={t('adminDashboard.kpi.completed')} value={stats.completed || 0} icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('adminDashboard.kpi.inProgress')} value={stats.inProgress || 0} icon={<IconRefresh size={18} />} tone="amber" />
          <KpiCard label={t('adminDashboard.kpi.avgDays')} value={stats.avgDays || 0} icon={<IconClock size={18} />} tone="purple" />
          <KpiCard label={t('adminDashboard.kpi.states')} value={stats.states || 0} icon={<IconMap size={18} />} tone="blue" />
          <KpiCard label={t('adminDashboard.kpi.officers')} value={stats.officers || 0} icon={<IconUser size={18} />} tone="red" />
          <KpiCard label={t('adminDashboard.kpi.uptime')} value="99.9%" icon={<IconActivity size={18} />} tone="green" />
          <KpiCard label={t('adminDashboard.kpi.apiCalls')} value="12.4K" icon={<IconSatellite size={18} />} tone="blue" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Applications by State */}
          <div className="card-gov p-6">
            <SectionHeader title={t('adminDashboard.stateTitle')} accent="saffron" className="mb-5" />
            <div className="space-y-4">
              {stateBreakdown.map((s, i) => (
                <div key={s.state}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-600 font-medium">{s.state}</span>
                    <span className="font-bold text-slate-900">{s.count}</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-navy to-saffron rounded-full transition-all duration-1000" style={{ width: `${s.pct}%`, animationDelay: `${i * 0.1}s` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SLA Compliance */}
          <div className="card-gov p-6">
            <SectionHeader title={t('adminDashboard.slaTitle')} accent="green" className="mb-5" />
            <div className="space-y-4">
              {[
                { stageKey: 'adminDashboard.sla.stages.survey', sla: '30d', actual: '22d', ok: true },
                { stageKey: 'adminDashboard.sla.stages.sia', sla: '60d', actual: '48d', ok: true },
                { stageKey: 'adminDashboard.sla.stages.notifications', sla: '7d', actual: '6d', ok: true },
                { stageKey: 'adminDashboard.sla.stages.objections', sla: '30d', actual: '35d', ok: false },
                { stageKey: 'adminDashboard.sla.stages.award', sla: '30d', actual: '18d', ok: true },
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                  <span className="text-sm text-slate-600 font-medium">{t(s.stageKey)}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">SLA: {s.sla}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${s.ok ? 'bg-green/10 text-green' : 'bg-red-500/10 text-red-600'}`}>{s.actual}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ══════ ANALYTICS ══════ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Acquisition Volume Over Time */}
          <div className="card-gov p-6">
            <SectionHeader title={t('adminDashboard.volumeTitle')} accent="saffron" right={<span className="text-[10px] px-2 py-0.5 rounded bg-saffron/10 text-saffron-dark font-bold uppercase">{t('adminDashboard.trend')}</span>} className="mb-5" />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={volumeData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gApp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16a34a" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area type="monotone" dataKey="filed" name={t('adminDashboard.chart.filed')} stroke="#1e3a8a" strokeWidth={2} fill="url(#gApp)" />
                  <Area type="monotone" dataKey="completed" name={t('adminDashboard.chart.completed')} stroke="#16a34a" strokeWidth={2} fill="url(#gDone)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Transfer Type Mix (Pie) */}
          <div className="card-gov p-6">
            <SectionHeader title={t('adminDashboard.projectTypeTitle')} accent="green" right={<span className="text-[10px] px-2 py-0.5 rounded bg-green/10 text-green-dark font-bold uppercase">{t('adminDashboard.distribution')}</span>} className="mb-5" />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={projectTypeMix} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={2}>
                    {projectTypeMix.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} formatter={(v) => [`${v}%`, t('adminDashboard.share')]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Stage Funnel / Bottleneck */}
          <div className="card-gov p-6">
            <SectionHeader title={t('adminDashboard.bottleneckTitle')} accent="purple" right={<span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-600 font-bold uppercase">{t('adminDashboard.funnel')}</span>} className="mb-5" />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stageFunnel} margin={{ top: 5, right: 5, left: -20, bottom: 0 }} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="stage" width={90} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="count" name={t('adminDashboard.projects')} radius={[0, 6, 6, 0]}>
                    {stageFunnel.map((d, i) => (
                      <Cell key={i} fill={d.stage.startsWith('Objections') ? '#dc2626' : d.stage.startsWith('R&R') ? '#f59e0b' : '#1e3a8a'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">{t('adminDashboard.bottleneckNote')}</p>
          </div>

          {/* District Collector Workload */}
          <div className="card-gov p-6">
            <SectionHeader title={t('adminDashboard.workloadTitle')} accent="blue" right={<span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 font-bold uppercase">{t('adminDashboard.load')}</span>} className="mb-5" />
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={collectorWorkload} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="tehsil" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="pending" name={t('adminDashboard.chart.pending')} fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="closed" name={t('adminDashboard.chart.closed')} fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* System Health */}
        <div className="card-gov p-6">
          <SectionHeader title={t('adminDashboard.healthTitle')} accent="blue" className="mb-5" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { service: 'API Gateway', status: 'healthy', latency: '12ms', uptime: '99.99%' },
              { service: 'PostgreSQL DB', status: 'healthy', latency: '3ms', uptime: '99.99%' },
              { service: 'GIS / PostGIS', status: 'healthy', latency: '45ms', uptime: '99.9%' },
              { service: 'Notifications', status: 'degraded', latency: '210ms', uptime: '99.5%' },
            ].map((s, i) => (
              <div key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-2.5 h-2.5 rounded-full ${s.status === 'healthy' ? 'bg-green animate-pulse' : 'bg-amber-500 animate-pulse'}`} />
                  <span className="text-sm font-bold text-slate-700">{s.service}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">{t('adminDashboard.health.latency')}</span>
                    <span className="font-medium text-slate-700">{s.latency}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">{t('adminDashboard.health.uptime')}</span>
                    <span className="font-medium text-slate-700">{s.uptime}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">{t('adminDashboard.health.status')}</span>
                    <span className={`font-semibold capitalize ${s.status === 'healthy' ? 'text-green' : 'text-amber-600'}`}>{t('adminDashboard.health.' + s.status)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
