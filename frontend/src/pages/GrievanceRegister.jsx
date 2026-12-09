import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import GrievanceRegistration from '../components/grievance/GrievanceRegistration';
import GrievanceStatus, { dateTime, statusText } from '../components/grievance/GrievanceLabels';
import { readDemoUser } from '../services/demoUserStorage';
import { caseGrievances, grievanceCategories, grievanceError, grievanceQueue, GRIEVANCE_OFFICER_ROLES } from '../services/grievanceService';

const initial = { search:'', category:'', type:'', status:'', priority:'', deadlineStatus:'' };
const STATUS = ['SUBMITTED','ACKNOWLEDGED','ASSIGNED','UNDER_REVIEW','INFORMATION_REQUIRED','HEARING_SCHEDULED','HEARING_COMPLETED','RESOLVED','REJECTED','REOPENED','CLOSED'];

export default function GrievanceRegister() {
  const { appId } = useParams();
  const actor=readDemoUser();
  const officer=GRIEVANCE_OFFICER_ROLES.includes(actor.role);
  const citizen=actor.role === 'citizen';
  const [mode, setMode] = useState('assigned-to-me');
  const [form, setForm] = useState(initial);
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(0);
  const [categories, setCategories] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [register, setRegister] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller=new AbortController();
    grievanceCategories(controller.signal).then((value) => {
      if (!controller.signal.aborted) setCategories(value);
    }).catch((failure) => { if (!controller.signal.aborted) setError(grievanceError(failure)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!citizen && !officer) return undefined;
    setResult(null);
    setError('');
    const controller=new AbortController();
    const params={ ...Object.fromEntries(Object.entries(filters).filter(([,value]) => value)), page, size:10 };
    const request=appId && !citizen ? caseGrievances(appId, params, controller.signal)
      : grievanceQueue(citizen ? 'my' : mode, { ...params, ...(appId ? { applicationReference:appId } : {}) }, controller.signal);
    request.then((value) => { if (!controller.signal.aborted) setResult(value); })
      .catch((failure) => { if (!controller.signal.aborted) setError(grievanceError(failure)); });
    return () => controller.abort();
  }, [citizen, officer, appId, mode, filters, page, revision]);

  const heading=citizen ? 'My grievances' : appId ? 'Case grievances and objections' : 'Grievance work queue';
  const fields=[
    ['category','Category',categories.map((category) => [category.code,category.name])],
    ['type','Type',[['GENERAL_GRIEVANCE','General grievance'],['ACQUISITION_OBJECTION','Formal acquisition objection']]],
    ['status','Status',STATUS.map((key) => [key,statusText(key)])],
    ['priority','Priority',['LOW','MEDIUM','HIGH','CRITICAL'].map((key) => [key,statusText(key)])],
    ['deadlineStatus','Deadline',['ON_TRACK','DUE_SOON','OVERDUE','COMPLETED'].map((key) => [key,statusText(key)])],
  ];
  return <div className="min-h-[80vh] bg-slate-50">
    <PageHeader title={heading} subtitle="DHARA demonstration grievance register" breadcrumbs={[{ label:heading }]}
      right={<Link className="btn-gov-saffron" to="/grievances/track">Track a grievance</Link>} />
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">
      {!citizen && !officer && <p className="card-gov p-4 text-sm">Select a <Link className="underline" to="/login">demonstration citizen or grievance officer</Link> to open the register.</p>}
      {citizen && <div className="flex flex-wrap gap-3 items-center">
        <button className="btn-gov-primary" onClick={() => setRegister(!register)}>{register ? 'Hide registration form' : 'Register a grievance'}</button>
        <Link className="text-sm text-navy underline" to="/compensation/my">My compensation and rehabilitation</Link>
      </div>}
      {citizen && register && <GrievanceRegistration categories={categories} initialCase={appId} onCreated={() => setRevision((value) => value+1)} />}
      {officer && !appId && <div className="flex gap-3">
        {[['assigned-to-me','Assigned to me'],['overdue','Overdue register']].map(([key,label]) => <button key={key}
          className={mode === key ? 'btn-gov-primary' : 'text-sm underline text-navy'} onClick={() => { setMode(key); setPage(0); }}>{label}</button>)}
      </div>}
      {(citizen || officer) && <>
        <form className="card-gov p-4 grid gap-3 sm:grid-cols-3 text-sm" onSubmit={(event) => {
          event.preventDefault(); setPage(0); setFilters({ ...form });
        }}>
          <label>Search grievances<input className="input-gov block w-full" value={form.search} maxLength={180}
            placeholder="Reference, project, title or parcel" onChange={(event) => setForm({ ...form, search:event.target.value })} /></label>
          {fields.map(([key,label,values]) => <label key={key}>{label}<select className="input-gov block w-full" value={form[key]}
            onChange={(event) => setForm({ ...form, [key]:event.target.value })}>
            <option value="">All</option>{values.map(([code,name]) => <option key={code} value={code}>{name}</option>)}
          </select></label>)}
          <button className="btn-gov-primary justify-self-start">Search grievances</button>
        </form>
        {error && <p role="alert" className="text-sm text-red-700">{error}{' '}
          <button className="underline" onClick={() => setRevision((value) => value+1)}>Retry</button></p>}
        {!result && !error && <p role="status">Loading grievances…</p>}
        {result?.items.length === 0 && <p className="card-gov p-4 text-sm">No grievances match this view.</p>}
        {result?.items.map((item) => <article key={item.id} className="card-gov p-4 space-y-2">
          <div className="flex flex-wrap justify-between gap-2">
            <Link to={`/grievances/detail/${item.reference}`} className="font-semibold text-navy underline">{item.title}</Link>
            <GrievanceStatus status={item.status} deadline={item.deadline_status} />
          </div>
          <p className="text-sm text-slate-700">{item.reference} · {item.case_number} · {item.category} · {statusText(item.priority)} priority</p>
          <p className="text-xs text-slate-600">{item.assigned_officer || 'Unassigned'} · Submitted {dateTime(item.submitted_at)}</p>
        </article>)}
        {result?.total > result?.size && <nav aria-label="Grievance pages" className="flex items-center gap-3 text-sm">
          <button className="underline disabled:opacity-40" disabled={!page} onClick={() => setPage(page-1)}>Previous</button>
          <span>Page {page+1} of {Math.ceil(result.total/result.size)}</span>
          <button className="underline disabled:opacity-40" disabled={(page+1)*result.size >= result.total} onClick={() => setPage(page+1)}>Next</button>
        </nav>}
      </>}
    </div>
  </div>;
}
