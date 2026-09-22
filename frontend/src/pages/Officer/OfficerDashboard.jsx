import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MOCK_APPLICATIONS } from '../../mock/applications';
import PageHeader from '../../components/ui/PageHeader';
import KpiCard from '../../components/ui/KpiCard';
import { IconClock, IconActivity, IconCheckCircle, IconAlertTriangle, IconSearch, IconFileText } from '../../components/ui/Icons';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function OfficerDashboard() {
  const { t } = useLanguage();
  const [cases] = useState(() => MOCK_APPLICATIONS.filter((a) => a.stageIndex < 10));
  const [filter, setFilter] = useState('pending');
  const [search, setSearch] = useState('');

  const filtered = cases.filter((c) => {
    if (filter === 'all') return true;
    if (filter === 'pending') return c.stageIndex <= 3;
    if (filter === 'active') return c.stageIndex > 3 && c.stageIndex < 9;
    if (filter === 'completed') return c.stageIndex >= 9;
    return true;
  }).filter((c) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      c.projectName.toLowerCase().includes(q) ||
      c.district.toLowerCase().includes(q) ||
      c.applicantName.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <PageHeader
        title={t('officerDashboard.title')}
        subtitle={t('officerDashboard.subtitle')}
        breadcrumbs={[{ label: t('officerDashboard.breadcrumb') }]}
        right={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <IconSearch size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('officerDashboard.searchPh')}
                className="pl-8 pr-3 py-1.5 rounded-lg text-xs border border-slate-200 bg-white text-slate-700 w-44 focus:outline-none focus:border-navy"
              />
            </div>
            {['pending', 'active', 'completed', 'all'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                  filter === f ? 'bg-navy text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:border-navy/30 hover:bg-navy/5'
                }`}
              >
                {t('officerDashboard.filter.' + f)}
              </button>
            ))}
          </div>
        }
      />

      <div className="px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <KpiCard label={t('officerDashboard.kpi.pendingReview')} value={cases.filter((c) => c.stageIndex <= 3).length} icon={<IconClock size={18} />} tone="amber" />
          <KpiCard label={t('officerDashboard.kpi.activeAcquisitions')} value={cases.filter((c) => c.stageIndex > 3 && c.stageIndex < 9).length} icon={<IconActivity size={18} />} tone="blue" />
          <KpiCard label={t('officerDashboard.kpi.completedToday')} value={3} icon={<IconCheckCircle size={18} />} tone="green" />
          <KpiCard label={t('officerDashboard.kpi.slaBreach')} value={1} icon={<IconAlertTriangle size={18} />} tone="red" />
        </div>

        {/* Cases Table */}
        <div className="card-gov overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">{t('officerDashboard.queue.title')}</h2>
            <span className="text-xs text-slate-400">{filtered.length} {t('officerDashboard.queue.cases')}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600 text-xs uppercase tracking-wider">{t('officerDashboard.queue.caseId')}</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600 text-xs uppercase tracking-wider">{t('officerDashboard.queue.district')}</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600 text-xs uppercase tracking-wider">{t('officerDashboard.queue.type')}</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600 text-xs uppercase tracking-wider">{t('officerDashboard.queue.stage')}</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600 text-xs uppercase tracking-wider">{t('officerDashboard.queue.applied')}</th>
                  <th className="text-right px-5 py-3 font-semibold text-slate-600 text-xs uppercase tracking-wider">{t('officerDashboard.queue.action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center">
                      <IconFileText size={36} className="mx-auto text-slate-300 mb-3" />
                      <p className="text-sm font-semibold text-slate-500">{t('officerDashboard.queue.empty')}</p>
                      <p className="text-xs text-slate-400 mt-1">{t('officerDashboard.queue.emptyHint')}</p>
                    </td>
                  </tr>
                )}
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-5 py-4">
                      <span className="font-bold text-navy">#{c.id.slice(0, 8).toUpperCase()}</span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{c.district}</td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs font-medium capitalize">{t(`projectType.${c.projectType.toLowerCase()}`)}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                        c.stageIndex >= 9 ? 'bg-green/10 text-green'
                        : c.stageIndex >= 5 ? 'bg-blue-500/10 text-blue-600'
                        : 'bg-amber-100 text-amber-700'
                      }`}>
                        {t('officerDashboard.queue.stageLabel', { n: c.stageIndex + 1, label: c.currentStage?.replace(/_/g, ' ') })}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-500 text-xs">{new Date(c.appliedAt).toLocaleDateString('en-IN')}</td>
                    <td className="px-5 py-4 text-right">
                      <Link to={`/officer/cases/${c.id}`} className="inline-flex items-center gap-1 text-navy hover:text-navy-light text-xs font-semibold transition-colors">
                        {t('officerDashboard.queue.review')}
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
