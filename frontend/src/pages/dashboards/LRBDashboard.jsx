/**
 * LRB Dashboard — Land Requiring Body
 * Apne submitted proposals track karo, new requirement submit karo,
 * deposit/documents status dekho.
 */
import { Link } from 'react-router-dom';
import { MOCK_STAGES } from '../../mock/stages';
import { depositStatus, isUrgency } from '../../mock/complianceGates';
import { depositAmount, getAllLiveApps } from '../../services/applicationService';
import { useToast } from '../../components/ui/Toast';
import KpiCard from '../../components/ui/KpiCard';
import SectionHeader from '../../components/ui/SectionHeader';
import PageHeader from '../../components/ui/PageHeader';
import { IconSend, IconRefresh, IconCheckCircle, IconRupee, IconAlertTriangle, IconPlus } from '../../components/ui/Icons';
import { useState } from 'react';
import { useLanguage } from '../../components/i18n/LanguageProvider';

/** ₹ crore → formatted display, e.g. ₹12.50 Cr */
const fmt = (n) => `₹${(n || 0).toFixed(1).replace(/\.0$/, '')} Cr`;

const stageColor = (i) => {
  if (i >= 10) return 'bg-green/10 text-green';
  if (i >= 7)  return 'bg-emerald-100 text-emerald-700';
  if (i >= 4)  return 'bg-blue-100 text-blue-700';
  return 'bg-amber-100 text-amber-700';
};

const DOC_CHECKLIST = [
  { labelKey: 'lrbDashboard.doc.dpr', done: true },
  { labelKey: 'lrbDashboard.doc.sia', done: true },
  { labelKey: 'lrbDashboard.doc.survey', done: true },
  { labelKey: 'lrbDashboard.doc.environmental', done: false },
  { labelKey: 'lrbDashboard.doc.authorization', done: true },
  { labelKey: 'lrbDashboard.doc.cost', done: false },
];

export default function LRBDashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { t } = useLanguage();
  const [myProjects, setMyProjects] = useState(() => getAllLiveApps());
  const toast = useToast();

  const pendingDeposit = myProjects.filter((p) => depositStatus(p) !== 'cleared');
  const readyProjects = myProjects.filter((p) => p.stageIndex >= 10).length;

  const handleDeposit = async (app) => {
    const res = await depositAmount(app.id);
    if (res.ok) {
      setMyProjects((prev) => prev.map((x) => (x.id === app.id ? res.app : x)));
      toast.success(t('lrbDashboard.deposit.success', { amount: fmt(app.deposit.required) }));
    } else {
      toast.error(t('lrbDashboard.deposit.failed'));
    }
  };

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('lrbDashboard.title')}
        subtitle={`${user.org} · ${user.name}`}
        breadcrumbs={[{ label: t('lrbDashboard.breadcrumb') }]}
        right={
          <Link to="/apply" className="btn-gov-saffron inline-flex items-center gap-2 !text-sm !py-2.5 !px-5">
            <IconPlus size={16} />
            {t('lrbDashboard.newProposal')}
          </Link>
        }
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-8">

        {/* KPI Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <KpiCard label={t('lrbDashboard.kpi.proposalsSubmitted')} value={myProjects.length} icon={<IconSend size={18} />} tone="navy" />
          <KpiCard label={t('lrbDashboard.kpi.underProcess')} value={myProjects.filter((p) => p.stageIndex > 0 && p.stageIndex < 10).length} icon={<IconRefresh size={18} />} tone="amber" />
          <KpiCard label={t('lrbDashboard.kpi.possessionReady')} value={readyProjects} icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('lrbDashboard.kpi.pendingDeposit')} value={t('lrbDashboard.kpi.projects', { n: pendingDeposit.length })} icon={<IconRupee size={18} />} tone="red" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* My Projects */}
          <div className="lg:col-span-2 card-gov overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-sm font-bold text-slate-900">{t('lrbDashboard.myProposals')}</h2>
              <span className="text-xs text-slate-400">{t('lrbDashboard.proposalsCount', { n: myProjects.length })}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {myProjects.map((p) => {
                const dep = depositStatus(p);
                return (
                <Link key={p.id} to={`/track/${p.id}`} className="flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition group">
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm font-bold text-navy">#{p.id.slice(0,8).toUpperCase()}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${stageColor(p.stageIndex)}`}>
                        {t(`track.stage.${p.stageIndex + 1}`)}
                      </span>
                      {isUrgency(p) && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white inline-flex items-center gap-1"><IconAlertTriangle size={10} /> {t('lrbDashboard.urgency')}</span>
                      )}
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        dep === 'cleared' ? 'bg-green/10 text-green'
                          : dep === 'partial' ? 'bg-amber-100 text-amber-700'
                          : 'bg-red-50 text-red-600'
                      }`}>{t('lrbDashboard.deposit.label', { status: dep === 'cleared' ? t('lrbDashboard.deposit.cleared') : dep === 'partial' ? t('lrbDashboard.deposit.partial') : t('lrbDashboard.deposit.pending') })}</span>
                    </div>
                    <p className="text-xs text-slate-500">{p.projectName} · {p.district}, {p.state} · {p.landAreaAcres} acres</p>
                  </div>
                  <div className="text-right shrink-0 ml-4">
                    <div className="text-xs text-slate-400 mb-1">{t('lrbDashboard.stageProgress', { n: p.stageIndex + 1 })}</div>
                    <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-navy to-green rounded-full" style={{ width: `${((p.stageIndex + 1) / 11) * 100}%` }} />
                    </div>
                  </div>
                </Link>
                );
              })}
            </div>
          </div>

          {/* Document Checklist */}
          <div className="card-gov p-5">
            <SectionHeader title={t('lrbDashboard.docChecklist')} accent="saffron" className="mb-4" />
            <div className="space-y-3">
              {DOC_CHECKLIST.map((d, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${d.done ? 'bg-green/10 text-green' : 'bg-red-50 text-red-500'}`}>
                    {d.done ? '✓' : '!'}
                  </div>
                  <span className={`text-xs ${d.done ? 'text-slate-600' : 'text-red-600 font-medium'}`}>{t(d.labelKey)}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-500">
              {t('lrbDashboard.docSubmitted')}
            </div>
          </div>
        </div>

        {/* Deposit Status — s.19(2) declaration prerequisite */}
        <div className="card-gov p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <SectionHeader
              title={t('lrbDashboard.costDeposit')}
              accent="green"
              className="mb-0"
              right={<span className="text-[11px] text-slate-400 max-w-xs text-right">{t('lrbDashboard.costDeposit.desc')}</span>}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myProjects.map((d) => {
              const dep = depositStatus(d);
              const pct = Math.min(100, Math.round(((d.deposit?.deposited || 0) / (d.deposit?.required || 1)) * 100));
              return (
                <div key={d.id} className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                  <div className="flex justify-between items-center gap-2 mb-2">
                    <p className="text-xs font-semibold text-slate-800 leading-tight">{d.projectName}</p>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                      dep === 'cleared' ? 'bg-green/10 text-green' : dep === 'partial' ? 'bg-amber-100 text-amber-700' : 'bg-red-50 text-red-600'
                    }`}>{dep === 'cleared' ? t('lrbDashboard.deposit.cleared') : dep === 'partial' ? t('lrbDashboard.deposit.partial') : t('lrbDashboard.deposit.pending')}</span>
                  </div>
                  <div className="space-y-1 text-xs text-slate-500">
                    <div className="flex justify-between"><span>{t('lrbDashboard.costDeposit.required')}</span><span className="font-semibold text-slate-700">{fmt(d.deposit?.required)}</span></div>
                    <div className="flex justify-between"><span>{t('lrbDashboard.costDeposit.deposited')}</span><span className={`font-semibold ${dep === 'cleared' ? 'text-green' : 'text-red-600'}`}>{fmt(d.deposit?.deposited)}</span></div>
                  </div>
                  <div className="mt-2 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${dep === 'cleared' ? 'bg-green' : dep === 'partial' ? 'bg-amber-500' : 'bg-red-400'}`} style={{ width: `${pct}%` }} />
                  </div>
                  {dep !== 'cleared' && (
                    <button
                      onClick={() => handleDeposit(d)}
                      className="mt-3 w-full btn-gov-saffron !text-xs !py-2 inline-flex items-center justify-center gap-1.5"
                    >
                      <IconRupee size={14} /> {t('lrbDashboard.costDeposit.btn', { amount: fmt(d.deposit?.required) })}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
