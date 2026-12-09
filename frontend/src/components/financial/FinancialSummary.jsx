import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { casePath, financeError, financeGet } from '../../services/financialService';
import { FinancialStats, money } from './FinancialUi';

export function financialStats(compensation,rehabilitation) {
  return [
    ['Estimated compensation',money(compensation.estimated)],['Approved compensation',money(compensation.approved)],
    ['Acquisition deposit',money(compensation.deposited)],['Simulated disbursements',money(compensation.paid)],
    ['Outstanding compensation',money(compensation.outstanding)],['Unpaid deposit balance',money(compensation.available)],
    ['Rehabilitation delivered',money(rehabilitation.delivered_amount)],['Affected families',rehabilitation.families],
  ];
}

export default function FinancialSummary({ app,revision }) {
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(() => {
    const controller=new AbortController();
    const base=casePath(app.id);
    Promise.all([financeGet(`${base}/compensation/summary`,controller.signal),financeGet(`${base}/rehabilitation/summary`,controller.signal)])
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch((failure) => { if (!controller.signal.aborted) setError(financeError(failure)); });
    return () => controller.abort();
  },[app.id,revision]);
  return <section className="card-gov p-5 space-y-3" aria-labelledby="case-financial">
    <div className="flex flex-wrap justify-between gap-2">
      <h2 id="case-financial" className="font-semibold text-navy">Compensation and Rehabilitation</h2>
      <Link className="text-sm text-navy underline" to={`/track/${encodeURIComponent(app.caseNumber)}/compensation`}>Open financial workspace</Link>
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!data && !error && <p role="status" className="text-sm">Loading demonstration financial summary…</p>}
    {data && <FinancialStats values={financialStats(...data)} />}
  </section>;
}
