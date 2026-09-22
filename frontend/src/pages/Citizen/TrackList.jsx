import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import { getMyApplications } from '../../services/applicationService';
import { MOCK_STAGES } from '../../mock/stages';
import { noticesForApp } from '../../mock/notifications';
import { ulpinForApp } from '../../mock/parcelProjects';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function TrackList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [apps, setApps] = useState([]);
  const [query, setQuery] = useState(() => searchParams.get('q') || '');
  const [type, setType] = useState('all');
  const { t } = useLanguage();

  useEffect(() => { getMyApplications().then(setApps); }, []);

  // Sync URL ?q= param to search state when page loads with a query
  useEffect(() => {
    const urlQ = searchParams.get('q');
    if (urlQ && urlQ !== query) setQuery(urlQ);
  }, [searchParams]);

  // Sync local query back to URL (so navbar search bar stays in sync)
  const updateQuery = (val) => {
    setQuery(val);
    if (val.trim()) setSearchParams({ q: val.trim() }, { replace: true });
    else setSearchParams({}, { replace: true });
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter((a) => {
      const matchesType = type === 'all' || a.projectType === type;
      if (!matchesType) return false;
      if (!q) return true;
      const haystack = [
        a.id,
        ulpinForApp(a),
        a.projectName,
        a.khasraNo,
        a.village,
        a.tehsil,
        a.district,
        a.state,
        // NOTE: applicantName is private — not included in public search
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    });
  }, [apps, query, type]);

  const projectTypes = [...new Set(apps.map((a) => a.projectType))].sort();

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <PageHeader
        title={t('track.list.title')}
        subtitle={t('track.list.subtitle')}
        breadcrumbs={[{ label: t('track.list.title') }]}
      />

      {/* Search */}
      <div className="px-4 sm:px-6 lg:px-8 py-5">
        <div className="card-gov p-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="flex-1 flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2.5">
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                value={query}
                onChange={(e) => updateQuery(e.target.value)}
                placeholder={t('track.list.searchPlaceholder')}
                className="flex-1 text-sm outline-none"
              />
              {query && (
                <button onClick={() => updateQuery('')} className="text-slate-400 hover:text-slate-600 text-xs">{t('track.list.clear')}</button>
              )}
            </div>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="text-sm border border-slate-200 rounded-xl px-3 py-2.5 bg-white"
            >
              <option value="all">{t('track.list.allTypes')}</option>
              {projectTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">{t('track.list.results', { n: results.length })}</p>
        </div>

        {/* Results */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-3 pb-12">
          {results.length === 0 ? (
            <div className="card-gov p-10 text-center text-sm text-slate-500 lg:col-span-2">
              {t('track.list.noResults')}
            </div>
          ) : (
            results.map((a) => {
              const stage = MOCK_STAGES[a.stageIndex];
              const notices = noticesForApp(a);
              return (
                <Link key={a.id} to={`/track/${a.id}`} className="card-gov p-5 hover:shadow-lg transition group">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-400 tracking-wide">
                          #{a.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-brand-100 text-brand-700">{t(`projectType.${a.projectType.toLowerCase()}`)}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1 group-hover:text-brand-700 transition">
                        {a.projectName}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {a.village}, {a.tehsil} · {a.district}, {a.state} · {a.landAreaAcres} {t('common.unit.acres')}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${
                        a.stageIndex >= 10 ? 'bg-green/10 text-green'
                          : a.stageIndex >= 7 ? 'bg-amber-100 text-amber-700'
                          : 'bg-navy text-white'
                      }`}>
                        {a.stageIndex >= 10 ? t('track.list.acquired') : `${stage?.label || t('track.list.stageOf', { n: a.stageIndex + 1 })}`}
                      </span>
                    </div>
                  </div>

                  {/* Stage progress */}
                  <div className="mt-3 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-navy to-green rounded-full" style={{ width: `${((a.stageIndex + 1) / 11) * 100}%` }} />
                  </div>

                  <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-400">
                    <span>ULPIN: <b className="text-slate-600">{ulpinForApp(a)}</b></span>
                    <span className="text-slate-200">|</span>
                    <span>{t('track.list.notices', { n: notices.length })}</span>
                    <span className="ml-auto text-brand-600 font-bold">{t('track.list.viewProject')}</span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}