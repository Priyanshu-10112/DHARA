import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import { FinancialTable,PdfLink,money,label } from '../components/financial/FinancialUi';
import { financeError,financeGet } from '../services/financialService';
import { listApplications } from '../services/applicationService';

export default function MyCompensationPage() {
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(() => {
    const controller=new AbortController();
    Promise.all([financeGet('/compensation/beneficiaries/my',controller.signal,true),
      listApplications({ status:'SUBMITTED',size:100,signal:controller.signal })])
      .then(async ([allocations,cases]) => {
        const payments=await Promise.all(allocations.map(async (row) => [
          row.id, ...(await financeGet(`/compensation/beneficiaries/${row.id}/payments`,controller.signal))
            .filter((item) => item.status==='SUCCESS'),
        ]));
        if (!controller.signal.aborted) setData({ allocations,cases:cases.items,payments });
      })
      .catch((failure) => { if (!controller.signal.aborted) setError(financeError(failure)); });
    return () => controller.abort();
  },[]);
  return <div className="min-h-[80vh] bg-slate-50">
    <PageHeader title="My compensation" subtitle="Approved allocations for the selected fictional landowner" />
    <div className="max-w-6xl mx-auto p-5 space-y-4">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!data && !error && <p role="status">Loading demonstration allocations…</p>}
      {data && <>
        <section className="card-gov p-5 space-y-3">
          <h2 className="font-semibold text-navy">My approved allocations and simulated receipts</h2>
          <FinancialTable headers={['Acquisition case','Khasra','Allocated','Paid','Outstanding','Statements and receipts']}
            rows={data.allocations.map((item) => ({ key:item.id,cells:[
              <Link className="underline text-navy" to={`/track/${item.case_number}/compensation`}>{item.project_name}</Link>,
              item.khasra_number,money(item.allocated),money(item.disbursed),money(item.outstanding),
              <div className="flex flex-col gap-1"><PdfLink path={`/compensation/beneficiaries/${item.id}/statement`}>Download allocation statement</PdfLink>
                {(data.payments.find(([id]) => id===item.id)?.slice(1) || []).map((payment) => (
                  <PdfLink key={payment.id} path={`/compensation/payments/${payment.id}/receipt`}>Download simulated receipt · {money(payment.amount)}</PdfLink>
                ))}
                {item.held && <span className="text-xs text-amber-800">On hold</span>}
              </div>,
            ] }))} empty="No approved allocation is associated with the selected demo landowner." />
        </section>
        <section className="card-gov p-5 space-y-2">
          <h2 className="font-semibold text-navy">Case compensation and rehabilitation</h2>
          {data.cases.map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-3 text-sm">
            <Link className="underline text-navy" to={`/track/${item.caseNumber}/compensation`}>{item.details?.projectName || item.caseNumber}</Link>
            <span>{label(item.status)}</span>
          </div>)}
        </section>
      </>}
    </div>
  </div>;
}
