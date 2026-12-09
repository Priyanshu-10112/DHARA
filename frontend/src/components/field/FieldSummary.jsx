import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { fieldRead,fieldCase,fieldError } from '../../services/fieldService';
import { FinancialStats } from '../financial/FinancialUi';

export const metres=(value) => value==null?'—':`${new Intl.NumberFormat('en-IN',{maximumFractionDigits:4}).format(value)} m²`;

export function FieldTotals({ value }) {
  const survey=value.activities.find((item) => item.type_code==='LAND_SURVEY');
  const measured=value.activities.find((item) => item.type_code==='LAND_MEASUREMENT');
  return <FinancialStats values={[
    ['Affected parcels',value.affected_parcels],['Verified survey',survey?`${survey.verified} / ${survey.applicable}`:'—'],
    ['Verified measurement',measured?`${measured.verified} / ${measured.applicable}`:'—'],['Verified inspections',value.verified_inspections],
    ['Pending tasks',value.pending_tasks],['Overdue tasks',value.overdue_tasks],['Open field issues',value.open_issues],
    ['Verified simulated possession',metres(value.verified_possession_m2)],['Confirmed simulated handover',metres(value.confirmed_handover_m2)],
  ]} />;
}

export default function FieldSummary({ app,revision }) {
  const [value,setValue]=useState(null);
  const [error,setError]=useState('');
  useEffect(() => {
    const controller=new AbortController();
    setError('');
    fieldRead(`${fieldCase(app.id)}/field-summary`,controller.signal).then((item) => {
      if (!controller.signal.aborted) setValue(item);
    }).catch((failure) => { if (!controller.signal.aborted) setError(fieldError(failure)); });
    return () => controller.abort();
  },[app.id,revision]);
  return <section className="card-gov p-5 space-y-3" aria-labelledby="case-field-operations">
    <div className="flex flex-wrap justify-between gap-2">
      <h2 id="case-field-operations" className="font-semibold text-navy">Field Operations and Daily Progress</h2>
      <div className="flex gap-4">
        <Link className="underline text-sm text-navy" to={`/field?case=${encodeURIComponent(app.caseNumber)}`}>Open field workspace</Link>
        <Link className="underline text-sm text-navy" to={`/map?case=${encodeURIComponent(app.caseNumber)}&field=1`}>Open field map</Link>
      </div>
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!value && !error && <p role="status" className="text-sm">Loading field progress…</p>}
    {value && <FieldTotals value={value} />}
  </section>;
}
