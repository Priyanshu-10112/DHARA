const STAGE_COLORS = {
  submitted: 'bg-blue-100 text-blue-700',
  under_verification: 'bg-yellow-100 text-yellow-700',
  notice_sent: 'bg-orange-100 text-orange-700',
  objection_window: 'bg-purple-100 text-purple-700',
  hearing_scheduled: 'bg-indigo-100 text-indigo-700',
  site_inspection: 'bg-teal-100 text-teal-700',
  order_passed: 'bg-green-100 text-green-700',
  verified: 'bg-emerald-100 text-emerald-700',
  record_updated: 'bg-sky-100 text-sky-700',
  completed: 'bg-gray-100 text-gray-700',
  rejected: 'bg-red-100 text-red-700',
};

export default function StatusBadge({ stage }) {
  const label = stage?.replace(/_/g, ' ') || 'Unknown';
  const color = STAGE_COLORS[stage] || 'bg-slate-100 text-slate-700';

  return (
    <span className={`inline-block px-2.5 py-0.5 rounded text-xs font-medium capitalize ${color}`}>
      {label}
    </span>
  );
}