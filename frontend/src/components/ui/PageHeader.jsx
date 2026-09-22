/**
 * PageHeader — shared official page shell band.
 * White band with breadcrumb, serif title, subtitle and optional action slot,
 * capped by the tricolor rule. Mirrors standard government-portal page headers.
 */
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageProvider';

export default function PageHeader({ title, subtitle, breadcrumbs = [], right, className = '' }) {
  const { t } = useLanguage();
  const crumbs = [{ label: t('nav.home'), to: '/' }, ...breadcrumbs];
  return (
    <div className={`bg-white border-b border-slate-200 ${className}`}>
      <div className="px-4 sm:px-6 lg:px-8 py-5">
        <nav aria-label={t('a11y.breadcrumb')} className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-400 mb-2">
          {crumbs.map((c, i) => (
            <span key={`${c.label}-${i}`} className="inline-flex items-center gap-1.5">
              {i > 0 && <span className="text-slate-300">/</span>}
              {c.to ? (
                <Link to={c.to} className="hover:text-navy transition">{c.label}</Link>
              ) : (
                <span className="text-navy font-medium" aria-current="page">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold text-slate-900 font-gov-serif">{title}</h1>
            {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
      </div>
      <div className="h-0.5 bg-gradient-to-r from-saffron via-navy to-green" />
    </div>
  );
}