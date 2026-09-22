/**
 * KpiCard — universal dashboard KPI card.
 * Replaces the repeated emoji-icon card pattern across all dashboards.
 *
 * Usage:
 *   <KpiCard label="Total Cases" value={48} icon={<IconFolder />} tone="navy" />
 *
 * tone maps to a colored icon container: navy | green | amber | red | blue | purple | saffron
 */
import React from 'react';

const TONES = {
  navy:    'bg-navy/10 text-navy',
  green:   'bg-green/10 text-green',
  amber:   'bg-amber-100 text-amber-600',
  red:     'bg-red-50 text-red-600',
  blue:    'bg-blue-50 text-blue-600',
  purple:  'bg-purple-50 text-purple-600',
  saffron: 'bg-saffron/10 text-saffron-dark',
};

export default function KpiCard({ label, value, icon, tone = 'navy', sub }) {
  const toneCls = TONES[tone] || TONES.navy;
  return (
    <div className="card-gov p-4">
      <div className="flex items-center gap-2.5 mb-2.5">
        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${toneCls}`}>
          {icon}
        </span>
        <span className="text-xs text-slate-500 leading-tight">{label}</span>
      </div>
      <p className={`text-2xl font-extrabold ${value?.startsWith?.('+') ? 'text-red-600' : 'text-slate-900'}`}>{value}</p>
      {sub && <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>}
    </div>
  );
}
