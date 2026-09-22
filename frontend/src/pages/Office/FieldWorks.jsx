/**
 * Field Verification Module — v4 Part C
 * Mobile-style site-inspection workspace used by LAO / District / field staff.
 * Survey · Measurement · Verification · R&R field updates with geo-tagged,
 * time-stamped evidence. District Collector reviews uploaded evidence.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import { FIELD_TASKS, fieldStats, coordsFor, projectLabelFor } from '../../mock/fieldWork';
import { useToast } from '../../components/ui/Toast';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const TYPE_ICON = { Survey: '📐', Measurement: '📏', Verification: '✅', Possession: '🔑', 'R&R Survey': '🏠' };

const STATUS_META = {
  verified: { key: 'fieldWorks.status.verified', cls: 'bg-green/10 text-green' },
  review:   { key: 'fieldWorks.status.review', cls: 'bg-amber-100 text-amber-700' },
  uploaded: { key: 'fieldWorks.status.uploaded', cls: 'bg-blue-100 text-blue-700' },
  pending:  { key: 'fieldWorks.status.pending', cls: 'bg-red-50 text-red-600' },
};

export default function FieldWorks() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const { t } = useLanguage();
  const role = user.role || 'lao';
  const [tasks, setTasks] = useState(FIELD_TASKS);
  const [typeFilter, setTypeFilter] = useState('all');
  const toast = useToast();
  const stats = fieldStats(role);

  const filtered = tasks.filter((task) => typeFilter === 'all' || task.type === typeFilter);
  const reviewable = ['district', 'lao', 'state'].includes(role);

  const advance = (id, action) => {
    setTasks((prev) => prev.map((task) => {
      if (task.id !== id) return task;
      if (action === 'verify') return { ...task, status: 'verified', verifiedBy: `${user.name || 'Officer'} · ${user.org || role}`, verifiedAt: new Date().toISOString() };
      if (action === 'send') return { ...task, status: 'review' };
      return task;
    }));
    toast.success(action === 'verify' ? t('fieldWorks.toast.verified') : t('fieldWorks.toast.submitted'));
  };

  return (
    <div className="min-h-[80vh] bg-slate-100">
      {/* Header */}
      <PageHeader
        title={t('fieldWorks.title')}
        subtitle={`${user.name} · ${user.org} · ${role}`}
        breadcrumbs={[{ label: t('fieldWorks.breadcrumb') }]}
      />

      {/* Phone-frame mock so the mobile-collection feel is explicit */}
      <div className="px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column — native-app style controls */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-1.5 overflow-hidden shadow-sm">
            <div className="rounded-xl bg-slate-50 p-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-2 border-b border-slate-200">{t('fieldWorks.appLabel')}</div>
            <div className="p-3">
              <div className="rounded-lg border border-navy/20 bg-navy text-white p-3 mb-2">
                <p className="text-[10px] text-slate-200">{t('fieldWorks.role')}</p>
                <p className="text-xs font-bold mt-0.5">{role === 'district' ? t('fieldWorks.roleDistrict') : t('fieldWorks.roleOfficer')}</p>
              </div>
              {['Survey', 'Measurement', 'Verification', 'Possession', 'R&R Survey'].map((typ) => (
                <button key={typ} onClick={() => setTypeFilter(typeFilter === typ ? 'all' : typ)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs mb-1 transition ${
                    typeFilter === typ ? 'bg-navy text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                  {TYPE_ICON[typ]} {typ}
                </button>
              ))}
              <button onClick={() => setTypeFilter('all')} className="w-full mt-1 text-[10px] text-navy font-semibold">
                {typeFilter === 'all' ? t('fieldWorks.showingAll') : t('fieldWorks.clearFilter')}
              </button>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">{t('fieldWorks.statsTitle')}</p>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span className="text-slate-500">{t('fieldWorks.inQueue')}</span><span className="font-bold text-amber-600">{stats.queue}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{t('fieldWorks.uploaded')}</span><span className="font-bold text-blue-600">{stats.uploaded}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{t('fieldWorks.verified')}</span><span className="font-bold text-green">{stats.verified}</span></div>
              <div className="flex justify-between"><span className="text-slate-500">{t('fieldWorks.totalTasks')}</span><span className="font-bold text-slate-800">{stats.total}</span></div>
            </div>
          </div>
        </div>

        {/* Right column — inspection records (mobile cards) */}
        <div className="lg:col-span-10 space-y-4">
          {filtered.map((task) => {
            const meta = STATUS_META[task.status];
            const geo = coordsFor(task);
            return (
              <div key={task.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="flex flex-col sm:flex-row">
                  {/* Photo thumbnails + geo-tag (mock capture) */}
                  <div className="sm:w-44 shrink-0 bg-slate-100 p-3 flex flex-col gap-2">
                    <div className="relative h-24 rounded-lg overflow-hidden bg-gradient-to-br from-navy to-green/70 flex items-center justify-center">
                      <span className="text-2xl opacity-70">{TYPE_ICON[task.type]}</span>
                      <span className="absolute bottom-1 right-1 bg-black/50 text-white text-[9px] px-1 py-0.5 rounded">{task.photos} {t('fieldWorks.photos')}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 leading-tight">
                      📍 {geo.lat}, {geo.lng}
                      <br />🛰 {task.tech}
                    </div>
                  </div>

                  {/* Record detail */}
                  <div className="flex-1 p-4">
                    <div className="flex items-start justify-between gap-3 mb-1">
                      <div>
                        <p className="text-xs font-bold text-navy mb-0.5">{task.id} · Khasra {task.khasra}</p>
                        <p className="text-sm font-bold text-slate-800 leading-tight">{projectLabelFor(task.projectId)}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap ${meta.cls}`}>{t(meta.key)}</span>
                    </div>
                    <p className="text-xs text-slate-600 mb-2">{task.notes}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100">{task.type}</span>
                      {task.verifiedBy
                        ? <span className="text-green-600">✓ {task.verifiedBy} · {new Date(task.verifiedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
                        : <span className="text-slate-400">{t('fieldWorks.awaitingVerification')}</span>}
                    </div>
                    {['review', 'uploaded', 'pending'].includes(task.status) && reviewable && (
                      <div className="mt-3 flex gap-2">
                        {task.status === 'pending' && (
                          <button onClick={() => advance(task.id, 'send')} className="text-xs font-semibold px-3 py-1.5 rounded bg-slate-800 text-white hover:bg-slate-700">🚚 {t('fieldWorks.uploadWork')}</button>
                        )}
                        {task.status !== 'verified' && (
                          <button onClick={() => advance(task.id, 'verify')} className="text-xs font-semibold px-3 py-1.5 rounded bg-green text-white hover:bg-green/90">
                            ✓ {t('fieldWorks.verifyRecord')}
                          </button>
                        )}
                        <Link to={`/officer/cases/${task.projectId}`} className="text-xs font-semibold px-3 py-1.5 rounded border border-slate-200 text-navy hover:bg-navy/5">
                          {t('fieldWorks.openCase')} →
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* New inspection form (mock capture) */}
          <div className="rounded-2xl border-2 border-dashed border-navy/30 bg-navy/5 p-5">
            <p className="text-xs font-bold text-slate-800 mb-3">📸 {t('fieldWorks.newRecord')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input placeholder={t('fieldWorks.khasraPh')} className="px-3 py-2 rounded-lg text-xs border border-slate-200 bg-white focus:outline-none focus:border-navy" />
              <select className="px-3 py-2 rounded-lg text-xs border border-slate-200 bg-white focus:outline-none focus:border-navy">
                {['Survey', 'Measurement', 'Verification', 'Possession', 'R&R Survey'].map((o) => <option key={o}>{o}</option>)}
              </select>
              <input placeholder={t('fieldWorks.observationPh')} className="px-3 py-2 rounded-lg text-xs border border-slate-200 bg-white focus:outline-none focus:border-navy sm:col-span-2" />
            </div>
            <button onClick={() => toast.success(t('fieldWorks.toast.captured'))} className="mt-3 text-xs font-semibold px-4 py-2 rounded bg-navy text-white hover:bg-navy/90">
              📡 {t('fieldWorks.captureBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
