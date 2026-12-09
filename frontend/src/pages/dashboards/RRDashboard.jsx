import { useCases } from '../../services/useCases';
import { caseAction } from '../../services/applicationService';
import CaseQueue from '../../components/stage/CaseQueue';
import { currentUser, isOpen } from '../../services/workflow';
/**
 * R&R Workspace — four statutory offices (LARR Act 2013)
 * Administrator (s.43) · Commissioner (s.44 + s.17(2) approval) ·
 * Social Audit (s.44(3)) · R&R Committee (s.45)
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { ENTITLEMENT_DEFS, RNR_AUDITS } from '../../mock/rnr';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconUsers, IconCheckCircle, IconRefresh, IconClock, IconFileText, IconLandmark, IconSearch, IconScale, IconScroll } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const STATUS_MAP = {
  complete: { key: 'rrDashboard.status.complete', cls: 'bg-green/10 text-green' },
  partial:  { key: 'rrDashboard.status.partial',  cls: 'bg-amber-100 text-amber-700' },
  pending:  { key: 'rrDashboard.status.pending',  cls: 'bg-red-50 text-red-600' },
};

const SCHEME_STATE = {
  approved:      { key: 'rrDashboard.scheme.approved', cls: 'bg-green/10 text-green' },
  under_review:  { key: 'rrDashboard.scheme.underReview', cls: 'bg-amber-100 text-amber-700' },
  draft:         { key: 'rrDashboard.scheme.draft', cls: 'bg-blue-100 text-blue-700' },
};

const AUDIT_STATE = {
  cleared:          { key: 'rrDashboard.audit.cleared', cls: 'bg-green/10 text-green' },
  clearance_pending: { key: 'rrDashboard.audit.clearancePending', cls: 'bg-amber-100 text-amber-700' },
  in_progress:      { key: 'rrDashboard.audit.inProgress', cls: 'bg-blue-100 text-blue-700' },
};

const TABS = [
  { key: 'admin',        icon: IconFileText, labelKey: 'rrDashboard.tab.admin',   subKey: 'rrDashboard.tab.adminSub' },
  { key: 'commissioner', icon: IconLandmark, labelKey: 'rrDashboard.tab.comm',    subKey: 'rrDashboard.tab.commSub' },
  { key: 'audit',        icon: IconSearch,   labelKey: 'rrDashboard.tab.audit',   subKey: 'rrDashboard.tab.auditSub' },
  { key: 'committee',    icon: IconScale,    labelKey: 'rrDashboard.tab.rr',      subKey: 'rrDashboard.tab.rrSub' },
];

export default function RRDashboard() {
  const user = currentUser();
  const { t } = useLanguage();
  const [tab, setTab] = useState('admin');
  const [filter, setFilter] = useState('all');

  const cases = useCases();
  const activeIds = new Set(cases.filter(isOpen).map(a => a.id));
  const schemes = cases.map(a=>a.scheme);
  const allFamilies = cases.flatMap(a=>a.families);
  const families = allFamilies.filter(f=>filter==='all' || f.status===filter);
  const counts = {total:allFamilies.length};
  for (const status of ['pending','partial','complete']) counts[status] = allFamilies.filter(f=>f.status===status).length;
  const delivery = [...new Set(allFamilies.flatMap(f=>f.entitlements))].map(scheme=>({scheme,
    entitled:allFamilies.filter(f=>f.entitlements.includes(scheme)).length,delivered:allFamilies.filter(f=>f.delivered.includes(scheme)).length}));
  const [message,setMessage] = useState('');
  async function act(id,action,input={}) {
    try {
      const result=await caseAction(id,action,input);
      setMessage(t(result.ok ? 'work.saved':'work.blocked'));
      return result.ok;
    } catch(error) { setMessage(error.message); return false; }
  }

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('rrDashboard.title')}
        subtitle={`${user.org} · ${user.name}`}
        breadcrumbs={[{ label: t('rrDashboard.breadcrumb') }]}
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        <CaseQueue /><p role="status">{message}</p>
        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('rrDashboard.kpi.affectedFamilies')} value={counts.total} icon={<IconUsers size={18} />} tone="navy" />
          <KpiCard label={t('rrDashboard.kpi.rrComplete')} value={`${counts.complete} / ${counts.total}`} icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('rrDashboard.kpi.partialDelivery')} value={counts.partial} icon={<IconRefresh size={18} />} tone="amber" />
          <KpiCard label={t('rrDashboard.kpi.pending')} value={counts.pending} icon={<IconClock size={18} />} tone="red" />
        </div>

        {/* Statutory office tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TABS.map((tabItem) => (
            <button
              key={tabItem.key}
              onClick={() => setTab(tabItem.key)}
              className={`text-left rounded-xl border p-4 transition-all ${
                tab === tabItem.key ? 'border-navy bg-navy text-white shadow-md' : 'border-slate-200 bg-white hover:border-navy/40'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <tabItem.icon size={16} />
                <span className="text-xs font-bold uppercase tracking-wide">{t(tabItem.labelKey)}</span>
              </div>
              <p className={`text-[11px] leading-snug ${tab === tabItem.key ? 'text-slate-200' : 'text-slate-500'}`}>{t(tabItem.subKey)}</p>
            </button>
          ))}
        </div>

        {/* ── Office 1: Administrator s.43 ── */}
        {tab === 'admin' && (
          <>
            <div className="card-gov overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <SectionHeader title={t('rrDashboard.admin.schemeTitle')} accent="saffron" className="mb-0" />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.project')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.district')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.families')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.draft')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.collector')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.commissioner')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schemes.map((s) => (
                      <tr key={s.projectId} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 text-xs font-semibold text-slate-800">
                          <Link to={`/track/${s.projectId}`} className="text-navy hover:underline">{s.project}</Link>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">{s.district}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{s.familiesCovered}</td>
                        <td className="px-5 py-3">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                            {s.draft === 'submitted' ? t('rrDashboard.admin.draftSubmitted') : t('rrDashboard.admin.draftInProgress')}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${s.collectorReview === 'cleared' ? 'bg-green/10 text-green' : s.collectorReview === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'}`}>
                            {s.collectorReview === 'cleared' ? t('rrDashboard.admin.cleared') : s.collectorReview === 'pending' ? t('rrDashboard.admin.underReview') : '—'}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          {s.commissioner === 'approved'
                            ? <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green/10 text-green">{t('rrDashboard.admin.approved17')}</span>
                            : activeIds.has(s.projectId) && s.status === 'draft'
                              ? <button onClick={()=>act(s.projectId,'scheme-submit')} className="btn-gov-primary">{t('work.submitScheme')}</button>
                              : <span>{t('rrDashboard.admin.underReview')}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <form className="card-gov p-4 flex flex-wrap gap-3" onSubmit={async e=>{
              e.preventDefault(); const form=e.currentTarget; const d=new FormData(form);
              if(await act(d.get('id'),'family-add',{name:d.get('name'),size:Number(d.get('size')),items:d.get('items').split(',')})) form.reset();
            }}>
              <select name="id" aria-label={t('work.case')} required><option value="">—</option>{schemes.filter(s=>activeIds.has(s.projectId) && s.status==='draft').map(s=><option key={s.projectId} value={s.projectId}>{s.project}</option>)}</select>
              <input name="name" required aria-label={t('rrDashboard.admin.name')} placeholder={t('rrDashboard.admin.name')} className="border p-2" />
              <input name="size" required type="number" min="1" aria-label={t('rrDashboard.admin.size')} placeholder={t('rrDashboard.admin.size')} className="border p-2 w-24"/>
              <input name="items" required aria-label={t('work.benefits')} placeholder={t('work.benefits')} className="border p-2"/>
              <button className="btn-gov-primary">{t('work.family')}</button>
            </form>
            {/* Affected family register with status filter */}
            <div className="card-gov overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{t('rrDashboard.admin.registerTitle')}</h2>
                <div className="flex gap-2">
                  {['all', 'pending', 'partial', 'complete'].map((s) => (
                    <button key={s} onClick={() => setFilter(s)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${filter === s ? 'bg-navy text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-navy/5'}`}>
                      {t('rrDashboard.filter.' + s)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.familyId')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.name')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.village')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.size')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.entitlements')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.delivered')}</th>
                      <th className="text-left px-5 py-3">{t('rrDashboard.admin.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {families.map((f) => (
                      <tr key={f.id} className="hover:bg-slate-50/50">
                        <td className="px-5 py-3 text-xs font-bold text-navy">{f.id}</td>
                        <td className="px-5 py-3 text-sm font-medium text-slate-800">{f.name}</td>
                        <td className="px-5 py-3 text-xs text-slate-500">{f.village}</td>
                        <td className="px-5 py-3 text-xs text-slate-600">{f.size} {t('rrDashboard.admin.members')}</td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap gap-1">
                            {f.entitlements.map((e, i) => (
                              <span key={i} className="px-1.5 py-0.5 rounded bg-navy/5 text-navy text-[10px] font-medium">{e}</span>
                            ))}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs text-slate-600">{f.delivered.length}/{f.entitlements.length}</span>
                          {activeIds.has(f.projectId) && schemes.find(s=>s.projectId===f.projectId)?.status==='approved' && f.entitlements.filter(e=>!f.delivered.includes(e)).map(e=><button className="block text-navy underline" key={e} onClick={()=>act(f.projectId,'deliver',{familyId:f.id,item:e})}>{t('work.deliver')} · {e}</button>)}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${STATUS_MAP[f.status].cls}`}>
                            {t(STATUS_MAP[f.status].key)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* ── Office 2: Commissioner s.44 + s.17(2) ── */}
        {tab === 'commissioner' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card-gov overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <SectionHeader title={t('rrDashboard.comm.pipelineTitle')} accent="navy" className="mb-1" />
                <p className="text-[11px] text-slate-400 mt-1">
                  {t('rrDashboard.comm.pipelineDesc')}
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {schemes.map((s) => (
                  <div key={s.projectId} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{s.project}</p>
                      <p className="text-[11px] text-slate-400">{s.district} · {s.familiesCovered} {t('rrDashboard.comm.affectedFamilies')}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {activeIds.has(s.projectId) && s.collectorReview === 'cleared' && s.status === 'under_review' && (
                        <button onClick={()=>act(s.projectId,'scheme-approve')}
                          className="btn-gov-saffron !text-xs !py-2">
                          {t('rrDashboard.comm.approveScheme')}
                        </button>
                      )}
                      {activeIds.has(s.projectId) && s.collectorReview === 'cleared' && s.status === 'under_review' && <button className="text-navy underline" onClick={()=>act(s.projectId,'scheme-return')}>{t('work.return')}</button>}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${SCHEME_STATE[s.status].cls}`}>
                        {t(SCHEME_STATE[s.status].key)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-gov p-5">
              <SectionHeader title={t('rrDashboard.comm.entitlementMatrix')} accent="saffron" />
              <div className="space-y-3">
                {ENTITLEMENT_DEFS.map((e) => (
                  <div key={e.key} className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                    <p className="text-xs font-semibold text-slate-800">{t(`rrDashboard.comm.entitle.${e.key.replace(/\s/g, '')}.label`)}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{t(`rrDashboard.comm.entitle.${e.key.replace(/\s/g, '')}.desc`)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Office 3: Social Audit s.44(3) ── */}
        {tab === 'audit' && (
          <div className="card-gov overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <SectionHeader title={t('rrDashboard.auditTab.title')} accent="green" className="mb-1" />
              <p className="text-[11px] text-slate-400 mt-1">
                {t('rrDashboard.auditTab.desc')}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.auditId')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.project')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.auditedOn')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.beneficiaries')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.findings')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.complaints')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.correctiveAction')}</th>
                    <th className="text-left px-5 py-3">{t('rrDashboard.auditTab.certificate')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {RNR_AUDITS.filter(r => cases.some(a => a.id === r.projectId)).map((a) => (
                    <tr key={a.auditId} className="hover:bg-slate-50/50">
                      <td className="px-5 py-3 text-xs font-bold text-navy">{a.auditId}</td>
                      <td className="px-5 py-3 text-xs font-semibold text-slate-800">{a.project}</td>
                      <td className="px-5 py-3 text-xs text-slate-500">{new Date(a.auditedAt).toLocaleDateString('en-IN')}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{a.coverage}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{a.findings}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{a.complaints}</td>
                      <td className="px-5 py-3 text-xs text-slate-600 max-w-[240px]">{a.resolvedAction}</td>
                      <td className="px-5 py-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${AUDIT_STATE[a.cert].cls}`}>
                          {t(AUDIT_STATE[a.cert].key)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Office 4: R&R Committee s.45 ── */}
        {tab === 'committee' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card-gov p-6">
              <SectionHeader title={t('rrDashboard.rr.deliveryTitle')} accent="saffron" className="mb-1" />
              <p className="text-[11px] text-slate-400 mb-5">
                {t('rrDashboard.rr.deliveryDesc')}
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={delivery} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="scheme" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="entitled"  name={t('rrDashboard.rr.entitled')}  fill="#0B2545" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="delivered" name={t('rrDashboard.rr.delivered')} fill="#138808" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-4">
              <div className="card-gov p-5">
                <SectionHeader title={t('rrDashboard.rr.actionRegister')} accent="navy" />
                <div className="space-y-3">
                  {cases.flatMap(a=>a.committeeNotes.map(n=><p key={a.id+n.at}>{a.projectName} · {n.note} · {n.by}</p>))}
                  <form className="grid gap-2" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;const d=new FormData(form);if(await act(d.get('id'),'committee-note',{note:d.get('note')})) form.reset();}}>
                    <select name="id" required aria-label={t('work.case')}>{cases.filter(isOpen).map(a=><option key={a.id} value={a.id}>{a.projectName}</option>)}</select>
                    <textarea className="border p-2" name="note" required aria-label={t('work.note')}/><button className="btn-gov-primary">{t('rrDashboard.rr.recordAction')}</button>
                  </form>
                </div>
              </div>
              <div className="card-gov p-5 bg-saffron/5 border-saffron/20">
                <h2 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2"><IconScroll size={16} className="text-navy" /> {t('rrDashboard.rr.statutoryBasis')}</h2>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {t('rrDashboard.rr.statutoryDesc')}
                </p>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
