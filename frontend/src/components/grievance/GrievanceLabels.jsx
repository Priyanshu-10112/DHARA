export const statusText = (key) => key ? key.toLowerCase().replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()) : '—';
export const dateTime = (value) => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';
export const indiaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());

export default function GrievanceStatus({ status, deadline }) {
  const color = deadline === 'OVERDUE' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-navy';
  return <span className={`rounded px-2 py-1 text-xs font-semibold ${color}`}>
    {statusText(status)}{deadline && <> · {statusText(deadline)}</>}
  </span>;
}
