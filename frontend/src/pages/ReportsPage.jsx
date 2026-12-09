import FiledDates from '../components/ui/FiledDates';
import { filedWithin } from '../services/caseMetrics';
/**
 * Reports & Analytics — Public page (v4 Part A #3)
 * National / State / District / Project views with charts derived
 * from mock application data. Matches v4 spec section 3.
 */
import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';
import { useCases } from '../services/useCases';
import { exportCases } from '../services/attachments';
import { useSearchParams } from 'react-router-dom';
import { MOCK_STAGES } from '../mock/stages';
import {
  buildStageFunnel, buildVolumeData, buildCollectorWorkload,
  buildProjectTypeMix, buildStateBreakdown,
} from '../mock/adminMetrics';
import { useLanguage } from '../components/i18n/LanguageProvider';

const PIE_COLORS = ['#c8102e', '#000080', '#138808', '#f59e0b', '#7c3aed', '#0891b2', '#be123c'];

export default function ReportsPage() {
  const { t } = useLanguage();
  const records = useCases(false);
  const [params] = useSearchParams();
  const [[from,to],setDates] = useState([params.get('from') || '', params.get('to') || '']);
  const [project, setProject] = useState('');
  const [scope, setScope] = useState(params.get('district') ? 'district' : params.get('state') ? 'state' : 'national'); // national | state | district | project
  const [stateFilter, setStateFilter] = useState(params.get('state') || '');
  const [districtFilter, setDistrictFilter] = useState(params.get('district') || '');

  // Derived filtered set
  const apps = useMemo(() => {
    let out = records.filter(a=>filedWithin(a,from,to));
    if (stateFilter) out = out.filter((a) => a.state === stateFilter);
    if (districtFilter) out = out.filter((a) => a.district === districtFilter);
    return project ? out.filter(a => a.id === project) : out;
  }, [records, stateFilter, districtFilter, project, from, to]);

  const funnel = useMemo(() => buildStageFunnel(apps), [apps]);
  const volume = useMemo(() => buildVolumeData(apps), [apps]);
  const collectorWork = useMemo(() => buildCollectorWorkload(apps), [apps]);
  const typeMix = useMemo(() => buildProjectTypeMix(apps), [apps]);
  const stateData = useMemo(() => buildStateBreakdown(apps), [apps]);

  // Summary KPIs
  const totalProjects = apps.length;
  const totalArea = apps.reduce((s, a) => s + a.landAreaAcres, 0);
  const completed = apps.filter((a) => a.closedAt).length;
  const inProgress = apps.filter((a) => !a.closedAt && a.currentStage !== 'rejected').length;
  const scheduledAreaProjects = apps.filter((a) => a.scheduledArea).length;

  // Unique values for filter dropdowns
  const states = [...new Set(records.map((a) => a.state))].sort();
  const districts = [...new Set(records.filter(a => !stateFilter || a.state === stateFilter).map((a) => a.district))].sort();

  const SCOPE_TABS = [
    { key: 'national', label: t('reports.scope.national') },
    { key: 'state', label: t('reports.scope.state') },
    { key: 'district', label: t('reports.scope.district') },
    { key: 'project', label: t('reports.scope.project') },
  ];

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <PageHeader
        title={t('reports.title')}
        subtitle={t('reports.subtitle')}
        breadcrumbs={[{ label: t('reports.title') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Scope tabs + filters */}
        <div className="card-gov p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
              {SCOPE_TABS.map((s) => (
                <button
                  key={s.key}
                  onClick={() => { setScope(s.key); setProject(''); if (s.key === 'national') setStateFilter(''); if (['national','state'].includes(s.key)) setDistrictFilter(''); }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                    scope === s.key
                      ? 'bg-navy text-white shadow'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {(scope === 'state' || scope === 'district' || scope === 'project') && (
              <select
                value={stateFilter}
                onChange={(e) => { setProject(''); setStateFilter(e.target.value); setDistrictFilter(''); }}
                className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="">{t('reports.allStates')}</option>
                {states.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}

            {(scope === 'district' || scope === 'project') && (
              <select
                value={districtFilter}
                onChange={e => { setProject(''); setDistrictFilter(e.target.value); }}
                className="text-xs border border-slate-200 rounded-lg px-3 py-1.5 bg-white"
              >
                <option value="">{t('reports.allDistricts')}</option>
                {districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {scope === 'project' && <select aria-label={t('work.case')} value={project} onChange={e => setProject(e.target.value)} className="border p-2 rounded">
            <option value="">{t('work.allProjects')}</option>{records.filter(a => (!stateFilter || stateFilter === a.state) && (!districtFilter || districtFilter === a.district)).map(a => <option key={a.id} value={a.id}>{a.projectName}</option>)}</select>}
          <FiledDates from={from} to={to} change={(a,b)=>setDates([a,b])} /><button className="btn-gov-primary" onClick={() => exportCases(apps)}>{t('work.export')}</button>
        </div>
        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {[
            { label: t('reports.kpi.totalProjects'), value: totalProjects, color: 'text-navy' },
            { label: t('reports.kpi.totalArea'), value: totalArea.toLocaleString(), color: 'text-saffron' },
            { label: t('reports.kpi.inProgress'), value: inProgress, color: 'text-amber-600' },
            { label: t('reports.kpi.completed'), value: completed, color: 'text-green' },
            { label: t('reports.kpi.scheduledArea'), value: scheduledAreaProjects, color: 'text-purple-600' },
          ].map((kpi) => (
            <div key={kpi.label} className="card-gov p-4 text-center">
              <p className={`text-2xl font-extrabold ${kpi.color}`}>{kpi.value}</p>
              <p className="text-[10px] text-slate-500 mt-1">{kpi.label}</p>
            </div>
          ))}
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Stage Funnel */}
          <div className="card-gov p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-saffron" /> {t('reports.chart.stageFunnel')}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={funnel} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis dataKey="stage" type="category" width={130} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#000080" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Volume Trend */}
          <div className="card-gov p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-green" /> {t('reports.chart.volumeTrend')}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={volume}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Area type="monotone" dataKey="filed" stroke="#c8102e" fill="#c8102e" fillOpacity={0.15} name={t('reports.chart.filed')} />
                <Area type="monotone" dataKey="completed" stroke="#138808" fill="#138808" fillOpacity={0.15} name={t('reports.chart.completed')} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Project Type Mix */}
          <div className="card-gov p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-navy" /> {t('reports.chart.typeMix')}
            </h3>
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="50%" height={220}>
                <PieChart>
                  <Pie data={typeMix} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ value }) => `${value}%`}>
                    {typeMix.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex-1 space-y-1.5">
                {typeMix.map((item, i) => (
                  <div key={item.name} className="flex items-center gap-2 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    <span className="text-slate-700 font-medium">{t(`projectType.${item.name.toLowerCase()}`)}</span>
                    <span className="text-slate-400 ml-auto">{item.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* District-wise Acquisition Progress */}
          <div className="card-gov p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-amber-500" /> {t('reports.chart.districtProgress')}
            </h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={collectorWork}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="tehsil" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="pending" stackId="a" fill="#f59e0b" name={t('reports.chart.inProgress')} />
                <Bar dataKey="closed" stackId="a" fill="#138808" name={t('reports.chart.completed')} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* State Breakdown (full width) */}
        <div className="card-gov p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-green" /> {t('reports.stateBreakdown')}
          </h3>
          <div className="space-y-3">
            {stateData.map((s) => (
              <div key={s.state} className="flex items-center gap-3">
                <span className="text-xs font-semibold text-slate-700 w-10">{s.state}</span>
                <div className="flex-1 bg-slate-100 rounded-full h-5 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-navy to-green rounded-full flex items-center justify-end pr-2"
                    style={{ width: `${Math.max(s.pct, 8)}%` }}
                  >
                    <span className="text-[10px] font-bold text-white">{s.pct}%</span>
                  </div>
                </div>
                <span className="text-xs text-slate-500 w-20 text-right">{t('reports.stateCount', { n: s.count })}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Project List (when filtered) */}
        {(scope === 'project' || stateFilter || districtFilter) && (
          <div className="card-gov p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-navy" /> {t('reports.projectsTitle', { n: apps.length })}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="text-left py-2 font-semibold">{t('reports.table.project')}</th>
                    <th className="text-left py-2 font-semibold">{t('reports.table.type')}</th>
                    <th className="text-left py-2 font-semibold">{t('reports.table.stateDistrict')}</th>
                    <th className="text-right py-2 font-semibold">{t('reports.table.area')}</th>
                    <th className="text-center py-2 font-semibold">{t('reports.table.stage')}</th>
                    <th className="text-right py-2 font-semibold">{t('reports.table.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {apps.map((a) => {
                    const stage = MOCK_STAGES[a.stageIndex];
                    return (
                      <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-2 font-semibold text-slate-900">{a.projectName}</td>
                        <td className="py-2 text-slate-600">{t(`projectType.${a.projectType.toLowerCase()}`)}</td>
                        <td className="py-2 text-slate-600">{a.state} / {a.district}</td>
                        <td className="py-2 text-right text-slate-700">{a.landAreaAcres}</td>
                        <td className="py-2 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            a.closedAt ? 'bg-green/10 text-green'
                              : a.stageIndex >= 7 ? 'bg-amber-100 text-amber-700'
                              : 'bg-brand-100 text-brand-700'
                          }`}>
                            {a.closedAt ? t('common.completed') : a.currentStage === 'rejected' ? t('work.rejected') : stage?.label}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          <Link to={`/track/${a.id}`} className="text-brand-600 font-bold hover:underline">
                            {t('reports.table.view')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="text-center text-[10px] text-slate-400 pb-8">
          {t('reports.summaryNote')}
        </div>
      </div>
    </div>
  );
}
