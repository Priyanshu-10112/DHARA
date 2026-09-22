/**
 * Skeleton — shimmer loading placeholders.
 * Replaces bare "Loading..." text with animated grey blocks.
 */
import React from 'react';

const base = 'animate-pulse rounded bg-slate-200/70';

export const SkeletonBlock = ({ className = '', style }) => (
  <div className={`${base} ${className}`} style={style} />
);

/** A single table row skeleton (5 columns). */
export const SkeletonRow = ({ cols = 5 }) => (
  <tr className="border-b border-slate-100 last:border-0">
    {Array.from({ length: cols }).map((_, i) => (
      <td key={i} className="px-4 py-3.5">
        <SkeletonBlock className={`h-3 ${i === 0 ? 'w-24' : i === cols - 1 ? 'w-12 ml-auto' : 'w-full max-w-[120px]'}`} />
      </td>
    ))}
  </tr>
);

/** A KPI card skeleton. */
export const SkeletonCard = ({ className = '' }) => (
  <div className={`card-gov p-4 ${className}`}>
    <div className="flex items-center gap-2 mb-3">
      <SkeletonBlock className="w-6 h-6 rounded-lg" />
      <SkeletonBlock className="h-3 w-28" />
    </div>
    <SkeletonBlock className="h-7 w-14" />
  </div>
);

/** Full table loading block with header + N rows. */
export const SkeletonTable = ({ rows = 4, cols = 5 }) => (
  <div className="card-gov overflow-hidden">
    <div className="px-5 py-4 border-b border-slate-200">
      <SkeletonBlock className="h-4 w-40" />
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <tbody className="divide-y divide-slate-100">
          {Array.from({ length: rows }).map((_, i) => (
            <SkeletonRow key={i} cols={cols} />
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/** KPI grid loading block. */
export const SkeletonKpis = ({ count = 4 }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);

export default SkeletonBlock;
