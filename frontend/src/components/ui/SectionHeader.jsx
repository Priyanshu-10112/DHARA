/**
 * SectionHeader — consistent section heading inside cards.
 * Replaces the repeated `<span className="w-1 h-4 rounded-full bg-…"/>` pattern.
 */
import React from 'react';
import { Accent } from './Icons';

export default function SectionHeader({ title, accent = 'saffron', sub, right, className = '' }) {
  return (
    <div className={`flex items-center justify-between mb-4 ${className}`}>
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
        <Accent color={accent} />
        {title}
      </h2>
      {sub && <span className="text-xs text-slate-400">{sub}</span>}
      {right && <span className="text-xs">{right}</span>}
    </div>
  );
}
