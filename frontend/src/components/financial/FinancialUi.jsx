import { useState } from 'react';
import { financeUrl } from '../../services/financialService';

const INR=new Intl.NumberFormat('en-IN',{ style:'currency', currency:'INR', minimumFractionDigits:2 });
export const money=(amount) => amount == null ? '—' : INR.format(amount);
export const label=(key) => key ? key.toLowerCase().replaceAll('_',' ').replace(/^./,(c) => c.toUpperCase()) : '—';
export const field=(name,text,type='text',options={}) => ({ name,text,type,...options });

export function PdfLink({ path, children, inline=false }) {
  return <a className="underline text-sm text-navy" href={financeUrl(path)} target={inline?'_blank':undefined} rel={inline?'noreferrer':undefined}>
    {children}
  </a>;
}

export function FinancialStats({ values }) {
  return <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
    {values.map(([description,value]) => <div key={description} className="rounded bg-slate-50 p-3">
      <dt className="text-xs text-slate-600">{description}</dt><dd className="text-sm font-semibold text-navy">{value}</dd>
    </div>)}
  </dl>;
}

export function FinancialTable({ headers, rows, empty='No records are available.' }) {
  if (!rows.length) return <p className="text-sm text-slate-600">{empty}</p>;
  return <div className="overflow-x-auto">
    <table className="w-full text-left text-sm text-slate-800">
      <thead className="bg-slate-100 text-xs text-navy"><tr>{headers.map((title) => <th key={title} scope="col" className="p-2">{title}</th>)}</tr></thead>
      <tbody>{rows.map(({ key, cells }) => <tr key={key} className="border-b border-slate-200">
        {cells.map((cell,index) => <td key={headers[index]} className="p-2">{cell}</td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

export function FinancialDialog({ action, busy, error, cancel, submit }) {
  const [draft,setDraft]=useState(action.defaults || {});
  const change=(name,event) => setDraft((values) => ({ ...values, [name]:event.target.value }));

  return <section role="dialog" aria-labelledby="financial-dialog-title" className="rounded-lg border border-slate-300 bg-slate-50 p-4">
    <h3 id="financial-dialog-title" className="font-semibold text-navy">{action.title}</h3>
    {action.note && <p className="mt-1 text-sm text-slate-700">{action.note}</p>}
    <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      if (busy) return;
      const values=Object.fromEntries(Object.entries(draft).filter(([,value]) => value !== ''));
      submit(action,values);
    }}>
      {action.fields?.map(({ name,text,type,options,required=true,min,step,maxLength }) => <label key={name} className="text-sm">
        {text}
        {type === 'textarea' ? <textarea className="input-gov block w-full" value={draft[name] || ''} maxLength={maxLength || 1200}
          required={required} onChange={(event) => change(name,event)} />
          : type === 'select' ? <select className="input-gov block w-full" value={draft[name] || ''} required={required}
            onChange={(event) => change(name,event)}>
            <option value="">Select</option>{options.map(([value,title]) => <option key={value} value={value}>{title}</option>)}
          </select>
            : <input className="input-gov block w-full" type={type} value={draft[name] || ''} required={required}
              min={min} step={step} maxLength={maxLength} onChange={(event) => change(name,event)} />}
      </label>)}
      {error && <p role="alert" className="sm:col-span-2 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button className="btn-gov-primary" disabled={busy}>Confirm {action.confirm || 'action'}</button>
        <button type="button" className="text-sm underline text-navy" disabled={busy} onClick={cancel}>Cancel</button>
      </div>
    </form>
  </section>;
}
