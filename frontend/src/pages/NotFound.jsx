import { Link } from 'react-router-dom';
import { APP_NAME } from '../config/env';
import { useLanguage } from '../components/i18n/LanguageProvider';

export default function NotFound() {
  const { t } = useLanguage();

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 bg-slate-50">
      <div className="text-center max-w-md">
        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 24'%3E%3Crect width='120' height='8' fill='%23FF9933'/%3E%3Crect y='8' width='120' height='8' fill='%23FFFFFF' stroke='%23e2e8f0'/%3E%3Crect y='16' width='120' height='8' fill='%23138808'/%3E%3C/svg%3E" alt="" className="w-28 h-6 mx-auto mb-8 rounded" />
        <div className="w-20 h-20 rounded-2xl bg-navy/5 flex items-center justify-center mx-auto mb-5">
          <span className="text-4xl font-extrabold text-navy">404</span>
        </div>
        <h1 className="font-gov-serif text-2xl text-slate-900 mb-2">{t('notFound.title')}</h1>
        <p className="text-sm text-slate-500 mb-8 leading-relaxed">
          {t('notFound.desc')}
        </p>
        <div className="flex gap-3 justify-center">
          <Link to="/" className="btn-gov-primary !px-6 !py-2.5 text-sm">
            ← {t('notFound.goHome', { app: APP_NAME })}
          </Link>
          <Link to="/help" className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition">
            {t('notFound.visitHelp')}
          </Link>
        </div>
      </div>
    </div>
  );
}
