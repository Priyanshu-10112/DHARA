import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import { useLanguage } from '../components/i18n/LanguageProvider';
import { noticeFileUrl, noticeTypes, publicNotices } from '../services/noticeService';

const EMPTY_FILTERS = { search: '', typeCode: '', district: '', from: '', to: '', deadlineStatus: '', sort: 'newest' };

export default function PublicNotices() {
  const { t } = useLanguage();
  const [form, setForm] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(0);
  const [types, setTypes] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    noticeTypes(controller.signal).then((data) => { if (!controller.signal.aborted) setTypes(data); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''));
    publicNotices({ ...params, page, size: 10 }, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult(data);
    }).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.response?.data?.message || 'Public notices could not be loaded.');
    });
    return () => controller.abort();
  }, [filters, page, retry]);

  const bind = (key) => ({ value: form[key], onChange: (event) => setForm({ ...form, [key]: event.target.value }) });

  return <div className="min-h-[80vh] bg-slate-50">
    <PageHeader title={t('notifications.title')} subtitle="Simulated public notices and gazette publications"
      breadcrumbs={[{ label: t('notifications.title') }]} />
    <div className="px-4 py-5 sm:px-6 lg:px-8 space-y-4">
      <form className="card-gov grid items-end gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => {
        event.preventDefault();
        setPage(0);
        setFilters({ ...form });
      }}>
        <label className="text-sm lg:col-span-2">Search public notices
          <input className="input-gov block w-full" type="search" placeholder="Project name, case reference or notice reference"
            maxLength={180} {...bind('search')} />
        </label>
        <label className="text-sm">Category<select className="input-gov block w-full" {...bind('typeCode')}>
          <option value="">All categories</option>
          {types.map((type) => <option key={type.code} value={type.code}>{type.name}</option>)}
        </select></label>
        <label className="text-sm">District<input className="input-gov block w-full" placeholder="e.g. Indore" maxLength={100} {...bind('district')} /></label>
        <label className="text-sm">Published from<input className="input-gov block w-full" type="date" {...bind('from')} /></label>
        <label className="text-sm">Published through<input className="input-gov block w-full" type="date" min={form.from || undefined} {...bind('to')} /></label>
        <label className="text-sm">Deadline status<select className="input-gov block w-full" {...bind('deadlineStatus')}>
          <option value="">All deadlines</option>
          {['UPCOMING','OPEN','DUE_SOON','EXPIRED','CLOSED'].map((option) =>
            <option key={option} value={option}>{option.toLowerCase().replaceAll('_',' ')}</option>)}
        </select></label>
        <label className="text-sm">Sort<select className="input-gov block w-full" {...bind('sort')}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select></label>
        <div className="flex gap-3">
          <button className="btn-gov-primary" type="submit">Search notices</button>
          <button className="text-sm text-navy underline" type="button" onClick={() => {
            setForm(EMPTY_FILTERS); setFilters(EMPTY_FILTERS); setPage(0);
          }}>Clear filters</button>
        </div>
      </form>
      {error && <p role="alert" className="text-sm text-red-700">{error}{' '}
        <button className="underline" type="button" onClick={() => setRetry((value) => value + 1)}>{t('login.demoRetry')}</button>
      </p>}
      {!result && !error && <p role="status">{t('common.loading')}</p>}
      {result?.items.length === 0 && <p className="card-gov p-4 text-sm text-slate-600">No published demonstration notices match these filters.</p>}
      {result?.items.map((notice) => <article key={notice.reference} className="card-gov p-4 space-y-2">
        <div className="flex flex-wrap justify-between gap-2">
          <h2 className="font-semibold text-navy">{notice.title}</h2>
          <span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-800">Simulated publication</span>
        </div>
        <p className="text-sm">{notice.reference} · {notice.category} · {notice.district || notice.state}</p>
        <p className="text-sm">
          <Link className="underline text-navy" to={`/track/${encodeURIComponent(notice.case_number)}`}>{notice.case_number}</Link> · {notice.project_name}
        </p>
        <p className="text-sm">Published {notice.publication_date} · {notice.publication_reference}
          {notice.objection_deadline && <> · Objection deadline {notice.objection_deadline}</>}
          {notice.hearing_date && <> · Hearing {notice.hearing_date}</>}
        </p>
        <div className="flex gap-4 text-sm text-navy">
          <a className="underline" href={noticeFileUrl(notice.reference, 'preview', true)} target="_blank" rel="noreferrer">Preview PDF</a>
          <a className="underline" href={noticeFileUrl(notice.reference, 'download', true)}>Download PDF</a>
        </div>
      </article>)}
      {result?.total > result?.size && <nav aria-label="Public notices pages" className="flex items-center gap-4 text-sm">
        <button className="underline disabled:opacity-50" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page+1} of {Math.ceil(result.total / result.size)}</span>
        <button className="underline disabled:opacity-50" disabled={(page+1)*result.size >= result.total}
          onClick={() => setPage(page + 1)}>Next</button>
      </nav>}
    </div>
  </div>;
}
