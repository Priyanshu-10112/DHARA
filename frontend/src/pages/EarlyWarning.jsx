import { currentUser } from '../services/workflow';
/**
 * Early Warning & Delay Alerts — v5 (SIH26016 Part D)
 *
 * Rule-based operational warnings computed from live workflow + daily-update
 * data. This is NOT an ML probability score (SIH26017 is the separate
 * predictive-delay problem statement).
 *
 * Officers log a daily status line per case; the rule layer + this console turn
 * it into On Track / Attention / Likely Delay / Overdue with auto-escalation
 * up the configured hierarchy (LAO → District → State → National).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import { getMyApplications, subscribeCases } from '../services/applicationService';
import {
  getEarlyWarningRows,
  getEarlyWarningSummary,
  logFieldUpdate,
  fetchAllDailyUpdates,
} from '../services/earlyWarningService';
import { EW_BADGE, EW_METER, EW_ORDER, ESCALATION_HIERARCHY } from '../mock/earlyWarning';
import { MOCK_STAGES } from '../mock/stages';
import { IconAlertTriangle, IconCheckCircle, IconClock, IconActivity, IconSearch, IconX } from '../components/ui/Icons';
import { useLanguage } from '../components/i18n/LanguageProvider';



const ICON_BY_STATUS = {
  on_track: IconCheckCircle,
  attention: IconActivity,
  likely_delay: IconClock,
  overdue: IconAlertTriangle,
};

const TONE = {
  on_track:     'text-green',
  attention:    'text-amber-600',
  likely_delay: 'text-orange-600',
  overdue:      'text-red-600',
};

const FIELD_STATUS = [
  { key: 'inProgress', labelKey: 'earlyWarning.fieldStatus.inProgress', badge: 'bg-blue-100 text-blue-700' },
  { key: 'blocked', labelKey: 'earlyWarning.fieldStatus.blocked', badge: 'bg-red-50 text-red-600' },
  { key: 'pendingEvidence', labelKey: 'earlyWarning.fieldStatus.pendingEvidence', badge: 'bg-amber-100 text-amber-700' },
  { key: 'completed', labelKey: 'earlyWarning.fieldStatus.completed', badge: 'bg-green/10 text-green' },
];

function getFieldStatusBadge(key) {
  const s = FIELD_STATUS.find((x) => x.key === key);
  return s ? s.badge : 'bg-slate-100 text-slate-600';
}

function Empty() {
  return { on_track: 0, attention: 0, likely_delay: 0, overdue: 0 };
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      {children}
    </div>
  );
}

export default function EarlyWarning() {
  const user = currentUser();
  const toast = useToast();
  const { t } = useLanguage();

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(Empty);
  const [feed, setFeed] = useState([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('all');
  const [district, setDistrict] = useState('all');
  const [stageIdx, setStageIdx] = useState('all');
  const [search, setSearch] = useState('');

  // Log-update modal
  const [logFor, setLogFor] = useState(null);
  const [form, setForm] = useState({ status: 'inProgress', observation: '', missingEvidence: '', pendingReason: '' });
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    const apps = (await getMyApplications()).filter(a=>!a.closedAt && a.currentStage !== 'rejected');
    const [r, s, f] = await Promise.all([
      getEarlyWarningRows(apps),
      getEarlyWarningSummary(apps),
      fetchAllDailyUpdates(),
    ]);
    setRows(r);
    setSummary(s);
    setFeed(f);
    setLoading(false);
  };

  useEffect(() => {
    let alive = true;
    let version = 0;
    const read = async () => {
      const request = ++version;
      const apps = (await getMyApplications()).filter(a=>!a.closedAt && a.currentStage !== 'rejected');
      const [r, s, f] = await Promise.all([
        getEarlyWarningRows(apps),
        getEarlyWarningSummary(apps),
        fetchAllDailyUpdates(),
      ]);
      if (!alive || request !== version) return;
      setRows(r); setSummary(s); setFeed(f); setLoading(false);
    };
    const load = () => read().catch(err => { if (alive) { setLoading(false); toast(err.message,'error'); } });
    load();
    const unsubscribe = subscribeCases(load);
    return () => { alive = false; unsubscribe(); };
  }, [toast]);

  const districts = useMemo(() => [...new Set(rows.map((x) => x.app.district))].sort(), [rows]);

  const filtered = rows.filter(({ app, ew }) => {
    if (statusFilter !== 'all' && ew.status !== statusFilter) return false;
    if (district !== 'all' && app.district !== district) return false;
    if (stageIdx !== 'all' && app.stageIndex !== Number(stageIdx)) return false;
    if (search) {
      const q = search.toLowerCase();
      if (
        !app.projectName.toLowerCase().includes(q) &&
        !app.id.toLowerCase().includes(q) &&
        !app.district.toLowerCase().includes(q) &&
        !(app.khasraNo || '').toLowerCase().includes(q)
      ) return false;
    }
    return true;
  });

  const latestByApp = useMemo(() => {
    const map = {};
    for (const u of feed) if (!map[u.appId] || u.at > map[u.appId].at) map[u.appId] = u;
    return map;
  }, [feed]);

  const escalated = rows.filter((x) => x.ew.status === 'overdue');
  const maxEscLevel = escalated.length ? Math.max(...escalated.map((x) => x.ew.escalationLevel)) : 0;
  const escalatedOwner = maxEscLevel > 0 ? ESCALATION_HIERARCHY[maxEscLevel]?.owner : null;

  const openLog = (app) => {
    setForm({ status: 'inProgress', observation: '', missingEvidence: '', pendingReason: '' });
    setLogFor(app);
  };

  const submitLog = async () => {
    setSaving(true);
    try {
      await logFieldUpdate({
      appId: logFor.id,
      officer: user.name || 'Officer',
      role: user.role || 'lao',
      ...form,
    });
    } catch (error) {
      toast(error.message,'error');
      return;
    } finally { setSaving(false); }
    setLogFor(null);
    toast(t('earlyWarning.updateRecorded'), 'success');
  };

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('earlyWarning.title')}
        subtitle={t('earlyWarning.subtitle')}
        breadcrumbs={[{ label: t('earlyWarning.breadcrumbs.operations'), to: '/officer' }, { label: t('earlyWarning.breadcrumbs.earlyWarning') }]}
        right={
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">{t('earlyWarning.ruleBased')}</span>
            <button onClick={() => refresh().then(() => toast(t('earlyWarning.refreshed'), 'info')).catch(err => toast(err.message,'error'))}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:border-navy/30 hover:text-navy transition">
              ↻ {t('earlyWarning.refresh')}
            </button>
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Escalation banner */}
        {escalated.length > 0 && (
          <div className={`rounded-xl px-4 py-3 flex items-center gap-3 border text-sm ${
            maxEscLevel >= 2 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
            <IconAlertTriangle size={18} className="shrink-0" />
            <p className="flex-1">
              <span className="font-bold">{t('earlyWarning.escalationBanner.casesOverdue', { n: escalated.length, plural: escalated.length > 1 ? 's' : '' })}</span>
              {escalatedOwner && <> — {t('earlyWarning.escalationBanner.escalatedTo', { owner: escalatedOwner, level: maxEscLevel })}</>}
              . {t('earlyWarning.escalationBanner.threshold')}
            </p>
          </div>
        )}

        {/* KPI strip — clickable status filters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {EW_ORDER.map((key) => {
            const Icon = ICON_BY_STATUS[key];
            const active = statusFilter === key;
            return (
              <button key={key} onClick={() => setStatusFilter(active ? 'all' : key)}
                className={`rounded-2xl border p-4 text-left transition-all ${
                  active ? 'border-navy shadow-md ring-2 ring-navy/10 bg-white' : 'border-slate-200 bg-white hover:border-navy/30 hover:shadow-sm'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${EW_BADGE[key]}`}>
                    <Icon size={18} />
                  </span>
                  <span className={`text-xs font-bold ${active ? 'text-navy' : 'text-slate-400'}`}>{active ? t('earlyWarning.kpi.filtering') : ''}</span>
                </div>
                <p className={`text-2xl font-extrabold ${TONE[key]} leading-none`}>{summary[key] || 0}</p>
                <p className="text-[11px] font-semibold text-slate-500 mt-1 uppercase tracking-wider">{t(`earlyWarning.status.${key}`)}</p>
              </button>
            );
          })}
        </div>

        {/* Filters */}
        <div className="card-gov p-4 flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {['all', ...EW_ORDER].map((f) => (
              <button key={f} onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  statusFilter === f ? 'bg-navy text-white' : 'bg-slate-50 text-slate-600 border border-slate-200 hover:border-navy/30'}`}>
                {f === 'all' ? t('earlyWarning.filters.allStatuses') : t(`earlyWarning.status.${f}`)}
              </button>
            ))}
          </div>
          <span className="text-slate-300 hidden md:inline">|</span>
          <select value={district} onChange={(e) => setDistrict(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-navy">
            <option value="all">{t('earlyWarning.filters.allDistricts')}</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={stageIdx} onChange={(e) => setStageIdx(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-navy">
            <option value="all">{t('earlyWarning.filters.allStages')}</option>
            {MOCK_STAGES.map((s) => <option key={s.index} value={s.index}>{t(`track.stage.${s.index + 1}`)}</option>)}
          </select>
          <div className="relative flex-1 min-w-40">
            <IconSearch size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('earlyWarning.searchPlaceholder')}
              className="pl-8 pr-3 py-1.5 w-full rounded-lg text-xs border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-navy" />
          </div>
        </div>

        {/* Main table */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t('earlyWarning.table.title')}</h2>
            <span className="text-xs text-slate-400">{t('earlyWarning.table.caseCount', { n: filtered.length, plural: filtered.length === 1 ? '' : 's' })}</span>
          </div>

          {loading ? (
            <div className="px-5 py-20 flex items-center justify-center">
              <div className="w-8 h-8 rounded-full border-4 border-navy/10 border-t-navy animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="text-left px-5 py-3">{t('earlyWarning.table.caseProject')}</th>
                    <th className="text-left px-5 py-3">{t('earlyWarning.table.stage')}</th>
                    <th className="text-left px-5 py-3 w-48">{t('earlyWarning.table.sla')}</th>
                    <th className="text-left px-5 py-3">{t('earlyWarning.table.status')}</th>
                    <th className="text-left px-5 py-3">{t('earlyWarning.table.reason')}</th>
                    <th className="text-right px-5 py-3">{t('earlyWarning.table.action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-5 py-14 text-center">
                        <IconCheckCircle size={34} className="mx-auto text-slate-300 mb-3" />
                        <p className="text-sm font-semibold text-slate-500">{t('earlyWarning.table.noCases')}</p>
                        <p className="text-xs text-slate-400 mt-1">{t('earlyWarning.table.clearFilters')}</p>
                      </td>
                    </tr>
                  )}
                  {filtered.map(({ app, ew }) => {
                    const latest = latestByApp[app.id];
                    const pct = ew.slaDays && ew.slaDays > 0 ? Math.min(100, Math.round((ew.elapsedDays / ew.slaDays) * 100)) : null;
                    return (
                      <tr key={app.id} className="hover:bg-slate-50/60 transition-colors align-top">
                        <td className="px-5 py-4">
                          <Link to={`/officer/cases/${app.id}`} className="text-navy font-bold hover:underline text-[13px] leading-snug block">
                            {app.projectName}
                          </Link>
                          <p className="text-xs text-slate-400 mt-0.5">
                            #{app.id.slice(0, 8).toUpperCase()} · {app.district}, {app.state} · Khasra {app.khasraNo}
                          </p>
                          {latest && (
                            <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1.5">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getFieldStatusBadge(latest.statusKey || latest.status)}`}>{t(`earlyWarning.fieldStatus.${latest.statusKey || latest.status}`)}</span>
                              <span className="truncate max-w-xs">{latest.observation || latest.pendingReason || '—'}</span>
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <p className="text-xs font-semibold text-slate-700">{ew.stageLabel}</p>
                          <p className="text-[11px] text-slate-400">{t('earlyWarning.table.owner', { owner: ew.owner })}</p>
                        </td>
                        <td className="px-5 py-4">
                          {pct !== null ? (
                            <>
                              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1.5">
                                <div className={`h-full rounded-full ${EW_METER[ew.status]} transition-all duration-700`} style={{ width: `${pct}%` }} />
                              </div>
                              <p className="text-[11px] text-slate-500">
                                <span className="font-semibold text-slate-700">{t('earlyWarning.table.daysElapsed', { elapsed: ew.elapsedDays, sla: ew.slaDays })}</span>
                                {ew.daysLeft !== null && <span className="text-slate-400">{t('earlyWarning.table.daysLeft', { days: ew.daysLeft })}</span>}
                              </p>
                            </>
                          ) : (
                            <p className="text-[11px] text-slate-400 font-medium">{t('earlyWarning.table.noSLA')}</p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${EW_BADGE[ew.status]}`}>
                            {t(`earlyWarning.status.${ew.status}`)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          {ew.reasons.length > 0 && (
                            <p className="text-[11px] text-slate-600 leading-snug">{ew.reasons[0]}</p>
                          )}
                          {ew.reasons.length > 1 && (
                            <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{t('earlyWarning.table.more', { n: ew.reasons.length - 1 })}</p>
                          )}
                          {ew.status === 'overdue' && (
                            <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-100">
                              ⚠ {t('earlyWarning.table.escalated', { level: ESCALATION_HIERARCHY[ew.escalationLevel]?.label })}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          {['district','lao'].includes(user.role) && !app.closedAt && app.currentStage !== 'rejected' && <button onClick={() => openLog(app)}
                            className="px-3 py-1.5 rounded-lg bg-navy/5 text-navy text-xs font-semibold hover:bg-navy hover:text-white transition mr-2">
                            📓 {t('earlyWarning.table.logUpdate')}
                          </button>}
                          <Link to={`/officer/cases/${app.id}`} className="text-navy hover:underline text-xs font-semibold">{t('earlyWarning.table.open')}</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Daily update feed + hierarchy */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card-gov p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-saffron" /> {t('earlyWarning.feed.title')}
              </h2>
              <span className="text-xs text-slate-400">{t('earlyWarning.feed.count', { n: feed.length })}</span>
            </div>
            <div className="space-y-3">
              {feed.length === 0 && (
                <p className="text-xs text-slate-400 py-4 text-center">{t('earlyWarning.feed.noUpdates')}</p>
              )}
              {feed.slice(0, 6).map((u) => {
                const app = rows.find((x) => x.app.id === u.appId)?.app;
                const d = new Date(u.at);
                return (
                  <div key={u.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-700">{app?.projectName || u.appId}</p>
                        <p className="text-[11px] text-slate-400">
                          {u.officer} · {u.role.toUpperCase()} · {d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} {d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        {u.observation && <p className="text-xs text-slate-600 mt-1.5">{u.observation}</p>}
                        {(u.missingEvidence || u.pendingReason) && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            {u.missingEvidence && <span className="block">📎 {t('earlyWarning.feed.missing', { evidence: u.missingEvidence })}</span>}
                            {u.pendingReason && <span className="block">⏳ {t('earlyWarning.feed.pending', { reason: u.pendingReason })}</span>}
                          </p>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${getFieldStatusBadge(u.statusKey || u.status)}`}>{t(`earlyWarning.fieldStatus.${u.statusKey || u.status}`)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card-gov p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-1">{t('earlyWarning.hierarchy.title')}</h2>
            <p className="text-[11px] text-slate-400 mb-4">{t('earlyWarning.hierarchy.desc')}</p>
            <div className="space-y-2">
              {ESCALATION_HIERARCHY.map((e) => {
                const n = escalated.filter((x) => x.ew.escalationLevel === e.level).length;
                return (
                  <div key={e.level} className={`flex items-center gap-3 rounded-xl border p-3 ${n > 0 ? 'bg-red-50/50 border-red-100' : 'border-slate-100 bg-slate-50/50'}`}>
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold ${n > 0 ? 'bg-red-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                      {e.level + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-700">{e.owner}</p>
                      <p className="text-[11px] text-slate-400">{t('earlyWarning.hierarchy.level', { level: e.label })}</p>
                    </div>
                    <span className={`text-xs font-extrabold ${n > 0 ? 'text-red-600' : 'text-slate-300'}`}>{n}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* v5 honesty note */}
        <div className="rounded-xl border border-navy/10 bg-navy/5 px-4 py-3 text-[11px] text-slate-500 leading-relaxed">
          <strong className="text-navy">{t('earlyWarning.note.title')}</strong> {t('earlyWarning.note.body')} <strong className="text-navy">{t('earlyWarning.note.not')}</strong> {t('earlyWarning.note.notBody')}
        </div>
      </div>

      {/* Log-update modal */}
      {logFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/40 backdrop-blur-sm" onClick={() => setLogFor(null)}>
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 p-6 animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{t('earlyWarning.modal.title')}</h3>
                <p className="text-xs text-slate-400 mt-0.5">{logFor.projectName} · #{logFor.id.slice(0, 8).toUpperCase()}</p>
              </div>
              <button onClick={() => setLogFor(null)} className="text-slate-400 hover:text-slate-700 p-1" aria-label={t('a11y.close')}>
                <IconX size={18} />
              </button>
            </div>
            <div className="space-y-4">
              <Field label={t('earlyWarning.modal.taskStatus')}>
                <div className="flex flex-wrap gap-2">
                  {FIELD_STATUS.map((s) => (
                    <button key={s.key} onClick={() => setForm((f) => ({ ...f, status: s.key }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        form.status === s.key ? 'border-navy bg-navy text-white' : 'border-slate-200 text-slate-600 hover:border-navy/30'}`}>
                      {t(s.labelKey)}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t('earlyWarning.modal.observation')}>
                <textarea value={form.observation} onChange={(e) => setForm((f) => ({ ...f, observation: e.target.value }))}
                  rows={3} placeholder={t('earlyWarning.modal.observationPh')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none" />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label={t('earlyWarning.modal.missingEvidence')}>
                  <input value={form.missingEvidence} onChange={(e) => setForm((f) => ({ ...f, missingEvidence: e.target.value }))}
                    placeholder={t('earlyWarning.modal.missingEvidencePh')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none" />
                </Field>
                <Field label={t('earlyWarning.modal.pendingReason')}>
                  <input value={form.pendingReason} onChange={(e) => setForm((f) => ({ ...f, pendingReason: e.target.value }))}
                    placeholder={t('earlyWarning.modal.pendingReasonPh')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none" />
                </Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setLogFor(null)} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition">{t('earlyWarning.modal.cancel')}</button>
              <button onClick={submitLog} disabled={saving}
                className="px-5 py-2 rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy-light disabled:opacity-50 transition">
                {saving ? t('earlyWarning.modal.saving') : `✓ ${t('earlyWarning.modal.recordUpdate')}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}