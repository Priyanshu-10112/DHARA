/**
 * LAO Dashboard — Land Acquisition Officer
 * Cases process karo: notifications, objections, enquiry, award, compensation.
 * Next-stage actions direct is dashboard se available hain.
 */
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMyApplications, advanceApplication } from '../../services/applicationService';
import { MOCK_STAGES } from '../../mock/stages';
import { hasPendingGates } from '../../mock/complianceGates';
import { summarize } from '../../mock/earlyWarning';
import { useToast } from '../../components/ui/Toast';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconFolder, IconClock, IconScroll, IconAlertTriangle, IconLock, IconSatellite } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const STAGE_ACTIONS = [
  'land_identification', 'sia_public_hearing', 'statutory_notifications',
  'objections_hearing', 'declaration_measurement', 'enquiry_valuation',
  'award_compensation', 'payment', 'rr_implementation',
];

export default function LAODashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { t } = useLanguage();
  const [cases, setCases] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [advancing, setAdvancing] = useState(null);
  const toast = useToast();

  useEffect(() => {
    getMyApplications().then(setCases);
  }, []);

  const projectTypes = [...new Set(cases.map((c) => c.projectType))];

  const filtered = cases.filter((c) => {
    if (filter === 'pending')   return c.stageIndex <= 3;
    if (filter === 'active')    return c.stageIndex > 3 && c.stageIndex < 9;
    if (filter === 'award')     return c.stageIndex === 7;
    if (filter === 'payment')   return c.stageIndex === 8;
    return true;
  }).filter((c) => {
    if (typeFilter !== 'all' && c.projectType !== typeFilter) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      c.projectName.toLowerCase().includes(q) ||
      c.district.toLowerCase().includes(q) ||
      c.applicantName.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  const handleAdvance = async (id) => {
    setAdvancing(id);
    const res = await advanceApplication(id);
    if (!res.ok) {
      toast(t('laoDashboard.toast.blocked', { id: id.slice(0, 6).toUpperCase(), reason: res.reason }), 'warn');
    } else {
      toast(t('laoDashboard.toast.advanced', { id: id.slice(0, 6).toUpperCase() }), 'success');
    }
    const updated = await getMyApplications();
    setCases(updated);
    setAdvancing(null);
  };

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('laoDashboard.title')}
        subtitle={`${user.circle} · ${user.district}, ${user.state}`}
        breadcrumbs={[{ label: t('laoDashboard.breadcrumb') }]}
        right={
          <div className="flex gap-2 flex-wrap items-center">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('laoDashboard.searchPh')}
              className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 bg-white text-slate-700 w-56 focus:outline-none focus:border-navy"
            />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-2 py-1.5 rounded-lg text-xs border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-navy capitalize"
            >
              <option value="all">{t('laoDashboard.filter.allTypes')}</option>
              {projectTypes.map((x) => <option key={x} value={x} className="capitalize">{x}</option>)}
            </select>
            {['all', 'pending', 'active', 'award', 'payment'].map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${filter === f ? 'bg-navy text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-navy/5'}`}>
                {f === 'all' ? t('laoDashboard.filter.all') : f === 'pending' ? t('laoDashboard.filter.pending') : f === 'active' ? t('laoDashboard.filter.active') : f === 'award' ? t('laoDashboard.filter.award') : t('laoDashboard.filter.payment')}
              </button>
            ))}
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('laoDashboard.kpi.totalCases')} value={cases.length} icon={<IconFolder size={18} />} tone="navy" />
          <KpiCard label={t('laoDashboard.kpi.pendingAction')} value={cases.filter(c => c.stageIndex <= 3).length} icon={<IconClock size={18} />} tone="amber" />
          <KpiCard label={t('laoDashboard.kpi.awardPending')} value={cases.filter(c => c.stageIndex === 7).length} icon={<IconScroll size={18} />} tone="purple" />
          <KpiCard label={t('laoDashboard.kpi.slaBreach')} value={1} icon={<IconAlertTriangle size={18} />} tone="red" />
        </div>

        {/* Early Warning strip — v5 Part D */}
        <Link to="/early-warning" className="card-gov p-4 flex items-center gap-4 hover:border-navy/40 transition group">
          <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-white transition-colors">
            <IconAlertTriangle size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-slate-900">{t('laoDashboard.ew.title')}</p>
            <p className="text-xs text-slate-500">{t('laoDashboard.ew.desc')}</p>
            {(() => {
              const s = summarize(cases);
              return (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-green/10 text-green">{s.on_track} {t('laoDashboard.ew.onTrack')}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-700">{s.attention} {t('laoDashboard.ew.attention')}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-700">{s.likely_delay} {t('laoDashboard.ew.likelyDelay')}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-500/10 text-red-600">{s.overdue} {t('laoDashboard.ew.overdue')}</span>
                </div>
              );
            })()}
          </div>
          <span className="text-navy text-xs font-semibold group-hover:translate-x-1 transition-transform">{t('laoDashboard.ew.open')}</span>
        </Link>

        {/* Field verification entry — v4 Part C */}
        <Link to="/field"
          className="card-gov p-5 flex items-center gap-4 hover:border-navy/40 transition group">
          <div className="w-11 h-11 rounded-xl bg-navy/10 text-navy flex items-center justify-center group-hover:bg-navy group-hover:text-white transition-colors">
            <IconSatellite size={22} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-slate-900">{t('laoDashboard.field.title')}</p>
            <p className="text-xs text-slate-500">{t('laoDashboard.field.desc')}</p>
          </div>
          <span className="text-navy text-xs font-semibold group-hover:translate-x-1 transition-transform">{t('laoDashboard.ew.open')}</span>
        </Link>

        {/* Compliance gates due strip */}
        {cases.some(hasPendingGates) && (
          <div className="card-gov p-5">
            <SectionHeader title={t('laoDashboard.gates.due')} accent="saffron" />
            <div className="grid md:grid-cols-3 gap-3">
              {cases.filter(hasPendingGates).map((c) => (
                <Link key={c.id} to={`/officer/cases/${c.id}`}
                  className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2.5 hover:bg-amber-50 transition">
                  <IconLock size={18} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{c.projectName}</p>
                    <p className="text-[11px] text-slate-500">#{c.id.slice(0, 8).toUpperCase()} · {t(`track.stage.${c.stageIndex + 1}`)}</p>
                  </div>
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">GATE</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Cases with inline action */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t('laoDashboard.queue.title')}</h2>
            <span className="text-xs text-slate-400">{t('laoDashboard.queue.count', { n: filtered.length })}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="text-left px-5 py-3">{t('laoDashboard.queue.caseId')}</th>
                  <th className="text-left px-5 py-3">{t('laoDashboard.queue.districtType')}</th>
                  <th className="text-left px-5 py-3">{t('laoDashboard.queue.currentStage')}</th>
                  <th className="text-left px-5 py-3">SLA</th>
                  <th className="text-left px-5 py-3">{t('laoDashboard.queue.nextAction')}</th>
                  <th className="text-right px-5 py-3">{t('laoDashboard.queue.detail')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-3">
                        <IconFolder size={22} className="text-slate-400" />
                      </div>
                      <p className="text-sm font-semibold text-slate-600">{t('laoDashboard.queue.empty')}</p>
                      <p className="text-xs text-slate-400 mt-1">{t('laoDashboard.queue.emptyHint')}</p>
                    </td>
                  </tr>
                )}
                {filtered.map((c) => {
                  const stage = MOCK_STAGES[c.stageIndex];
                  const slaOk = c.stageIndex !== 4; // mock: objections stage is breached
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/50">
                      <td className="px-5 py-4 font-bold text-navy">#{c.id.slice(0,8).toUpperCase()}</td>
                      <td className="px-5 py-4">
                        <p className="text-slate-700 font-medium">{c.district}</p>
                        <p className="text-xs text-slate-400 capitalize">{t(`projectType.${c.projectType.toLowerCase()}`)}</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700">
                          {t(`track.stage.${c.stageIndex + 1}`)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`text-xs font-semibold flex items-center gap-1 ${slaOk ? 'text-green' : 'text-red-600'}`}>
                          {slaOk ? t('laoDashboard.queue.slaOnTrack') : t('laoDashboard.queue.slaBreached')}
                        </span>
                        {stage?.deadlineHours > 0 && (
                          <p className="text-[10px] text-slate-400">{stage.deadlineHours}h SLA</p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {STAGE_ACTIONS.includes(c.currentStage) && c.stageIndex < 10 ? (
                          <button
                            onClick={() => handleAdvance(c.id)}
                            disabled={advancing === c.id}
                            className="px-3 py-1.5 rounded-lg bg-green/10 text-green text-xs font-semibold hover:bg-green/20 transition disabled:opacity-50"
                          >
                            {advancing === c.id ? '...' : `→ ${t('laoDashboard.action.' + c.currentStage)}`}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link to={`/officer/cases/${c.id}`} className="text-navy text-xs font-semibold hover:underline">{t('laoDashboard.queue.view')}</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stage-wise summary */}
        <div className="card-gov p-6">
          <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-saffron" />
            {t('laoDashboard.pipeline.title')}
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 gap-2">
            {MOCK_STAGES.map((s, i) => {
              const count = cases.filter(c => c.stageIndex === i).length;
              return (
                <div key={i} className={`rounded-lg p-2 text-center border ${count > 0 ? 'bg-navy/5 border-navy/20' : 'bg-slate-50 border-slate-100'}`}>
                  <div className={`text-base font-extrabold mb-0.5 ${count > 0 ? 'text-navy' : 'text-slate-300'}`}>{count}</div>
                  <div className="text-[9px] text-slate-500 leading-tight">{t(`track.stage.${s.index + 1}`)}</div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
