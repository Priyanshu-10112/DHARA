import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { listApplications, PROJECT_TYPE_CODES } from '../../services/applicationService';
import { readDemoUser } from '../../services/demoUserStorage';
import { useLanguage } from '../i18n/LanguageProvider';
import PageHeader from '../ui/PageHeader';

export default function ApplicationList({ mine = false, officer = false, embedded = false, titleKey = 'track.list.title' }) {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchKey = officer ? 'assignedQ' : 'q';
  const search = searchParams.get(searchKey) || '';
  const [type, setType] = useState('');
  const [status, setStatus] = useState(mine ? '' : 'SUBMITTED');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const actor = readDemoUser();

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError(false);
    const timer = setTimeout(() => {
      listApplications({ mine, assigned: officer, status: status || undefined, page, size: 10, search: search.trim() || undefined,
        projectType: type || undefined, signal: controller.signal, sort: 'id,asc' })
        .then((data) => { if (!controller.signal.aborted) setResult(data); })
        .catch(() => { if (!controller.signal.aborted) setError(true); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [mine, officer, page, search, status, type, retry, actor.id]);

  useEffect(() => {
    if (!mine && !officer) return;
    const refresh = () => setRetry((previous) => previous + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [mine, officer]);

  const updateSearch = (event) => {
    setPage(0);
    const params = new URLSearchParams(searchParams);
    if (event.target.value) params.set(searchKey, event.target.value);
    else params.delete(searchKey);
    setSearchParams(params, { replace: true });
  };

  return (
    <section className={embedded || mine ? 'bg-slate-50' : 'min-h-[80vh] bg-slate-50'}>
      {!embedded && <PageHeader title={t(titleKey)} subtitle={mine || officer ? actor.name : t('applications.demo')}
        breadcrumbs={[{ label: t(titleKey) }]}
        right={mine && <Link to="/apply" className="btn-gov-saffron !text-sm">{t('lrbDashboard.newProposal')}</Link>} />}
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        {(officer || mine) && <h2 className="text-lg font-semibold text-navy">
          {t(officer ? 'workflow.assignedApplications' : 'workflow.ownedApplications')}
        </h2>}
        <div className="card-gov p-4 flex flex-wrap gap-2">
          <input aria-label={t('track.list.searchPlaceholder')} value={search} onChange={updateSearch}
            className="input-gov flex-1 min-w-48" placeholder={t('track.list.searchPlaceholder')} />
          <select aria-label={t('track.list.allTypes')} className="input-gov" value={type} onChange={(event) => {
            setPage(0);
            setType(event.target.value);
          }}>
            <option value="">{t('track.list.allTypes')}</option>
            {PROJECT_TYPE_CODES.map((code) => <option key={code} value={code}>{t(`projectType.${code.toLowerCase()}`)}</option>)}
          </select>
          {mine && <select aria-label={t('applications.status')} className="input-gov" value={status} onChange={(event) => {
            setPage(0);
            setStatus(event.target.value);
          }}>
            <option value="">{t('applications.allStatuses')}</option>
            <option value="DRAFT">{t('applications.DRAFT')}</option>
            <option value="SUBMITTED">{t('applications.SUBMITTED')}</option>
          </select>}
        </div>
        {error && <div role="alert" className="card-gov p-4 text-red-700">
          {t('applications.loadError')}{' '}
          <button className="underline" type="button" onClick={() => setRetry((value) => value + 1)}>{t('login.demoRetry')}</button>
        </div>}
        {!error && !result && <p role="status" className="p-4 text-slate-600">{t('common.loading')}</p>}
        {result && (
          <div className="card-gov overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 text-xs text-slate-500">
              {t('track.list.results', { n: result.totalElements })}
            </div>
            {!result.items.length && <p className="p-6 text-sm text-slate-600">{t(officer ? 'workflow.noAssignments' : 'track.list.noResults')}</p>}
            <div className="divide-y divide-slate-100">
              {result.items.map((app) => {
                const identifier = app.caseNumber || app.id;
                const location = app.jurisdictionPath.filter(({ type: level }) => ['STATE', 'DISTRICT', 'TEHSIL'].includes(level));
                const route = officer ? '/officer/cases' : '/track';
                return (
                  <div key={app.id} className="px-5 py-4 flex justify-between items-center gap-4">
                    <div>
                      <Link className="font-semibold text-navy hover:underline" to={`${route}/${identifier}`}>
                        {app.details?.projectName || t('applications.untitled')}
                      </Link>
                      <p className="text-xs text-slate-500">{app.caseNumber || `#${app.id}`} · {location.map(({ name }) => name).join(' / ')}</p>
                    </div>
                    <div className="text-right">
                      <span className="bg-brand-100 text-brand-700 px-2 py-1 rounded text-xs">{t(app.workflowStatus ? `workflow.status.${app.workflowStatus}` : `applications.${app.status}`)}</span>
                      {app.workflowStatus && <p className="text-xs text-slate-600 mt-1">{t(`track.stage.${app.stageIndex + 1}`)}</p>}
                      {officer && <Link className="block mt-2 text-xs text-navy font-semibold" to={`${route}/${identifier}`}>
                        {t('workflow.reviewApplication')}
                        <span className="sr-only"> · {app.caseNumber}</span>
                      </Link>}
                      {mine && app.status === 'DRAFT' && <Link className="block mt-2 text-xs text-navy font-semibold" to={`/apply?draft=${app.id}`}>{t('applications.editDraft')}</Link>}
                    </div>
                  </div>
                );
              })}
            </div>
            {result.totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t text-sm">
                <button className="disabled:opacity-40" type="button" disabled={!page} onClick={() => setPage(page - 1)}>{t('common.back')}</button>
                <span>{page + 1} / {result.totalPages}</span>
                <button className="disabled:opacity-40" type="button" disabled={page + 1 >= result.totalPages} onClick={() => setPage(page + 1)}>{t('common.continue')}</button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
