import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { grievanceError, grievanceSummary, GRIEVANCE_OFFICER_ROLES } from '../../services/grievanceService';

const metrics = [
  ['total','Total grievances'],['open','Open'],['resolved','Resolved'],['formal_objections','Formal objections'],
  ['pending_hearings','Pending hearings'],['overdue','Overdue'],
];

export default function GrievanceSummary({ app, actor, revision }) {
  const [summary,setSummary]=useState(null);
  const [error,setError]=useState('');
  useEffect(() => {
    const controller=new AbortController();
    setError('');
    grievanceSummary(app.id,controller.signal).then((value) => { if (!controller.signal.aborted) setSummary(value); })
      .catch((failure) => { if (!controller.signal.aborted) setError(grievanceError(failure)); });
    return () => controller.abort();
  },[app.id,revision]);
  return <section className="card-gov p-5 space-y-3" aria-labelledby="case-grievances">
    <div className="flex flex-wrap justify-between gap-2">
      <h2 id="case-grievances" className="font-semibold text-navy">Grievances and Objections</h2>
      {(actor.role === 'citizen' || GRIEVANCE_OFFICER_ROLES.includes(actor.role)) ? (
        <Link to={`/grievances/${app.caseNumber}`} className="underline text-sm text-navy">Open case grievance register</Link>
      ) : <Link to="/grievances/track" className="underline text-sm text-navy">Track a grievance</Link>}
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!summary && !error && <p role="status" className="text-sm">Loading case grievance summary…</p>}
    {summary && <>
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {metrics.map(([key,label]) => <div key={key} className="rounded bg-slate-50 p-2 text-sm">
          <dt>{label}</dt><dd className="font-semibold">{summary[key]}</dd>
        </div>)}
      </dl>
      {!!summary.pending_prerequisites.length && <ul className="list-disc ml-5 text-sm text-amber-900">
        {summary.pending_prerequisites.map((item) => <li key={item}>{item}</li>)}
      </ul>}
    </>}
  </section>;
}
