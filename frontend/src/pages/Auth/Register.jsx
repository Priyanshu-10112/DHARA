import { Link, useNavigate } from 'react-router-dom';
import { APP_NAME, BRANDING } from '../../config/env';
import { IMAGES } from '../../config/images';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const ROLE_OPTIONS = [
  'login.role.pia.full',
  'login.role.affected',
  'login.role.lao',
  'login.role.collector',
];

export default function Register() {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();

  const handleSubmit = (e) => {
    e.preventDefault();
    navigate('/login');
  };

  return (
    <div className="min-h-[80vh] flex">
      {/* Left: Form */}
      <div className="flex-1 flex items-center justify-center px-4 py-12 bg-slate-50">
        <div className="w-full max-w-md">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-6">
            <Link to="/" className="hover:text-navy transition">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-navy">{t('nav.register')}</span>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-saffron via-white to-green"></div>

            <div className="text-center mb-8 pt-2">
              <div className="w-16 h-16 rounded-2xl bg-navy flex items-center justify-center mx-auto mb-4 shadow-lg shadow-navy/20">
                <img src={IMAGES.emblem} alt={t('img.nationalEmblem')} className="w-11 h-11 object-contain" />
              </div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.14em] mb-1">
                भारत सरकार · Government of India
              </p>
              <h1 className="text-xl font-extrabold text-slate-900 font-gov-serif">{t('register.heading')}</h1>
              <p className="text-sm text-slate-500 mt-1">{lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}, {lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry}</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('register.form.fullName')} <span className="text-red-500">*</span></label>
                <input type="text" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-navy/20 focus:border-navy/40 outline-none transition" required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('register.form.phoneEmail')} <span className="text-red-500">*</span></label>
                <input type="text" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-navy/20 focus:border-navy/40 outline-none transition" required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('register.form.password')} <span className="text-red-500">*</span></label>
                <input type="password" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-navy/20 focus:border-navy/40 outline-none transition" required />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t('register.form.role')} <span className="text-red-500">*</span></label>
                <select className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-navy/20 focus:border-navy/40 outline-none transition bg-white">
                  {ROLE_OPTIONS.map((rk) => (
                    <option key={rk}>{t(rk)}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="w-full btn-gov-primary !text-sm !py-3">
                {t('register.form.submit')}
              </button>
            </form>

            <p className="text-center text-xs text-slate-400 mt-6">
              {t('register.hasAccount')} <Link to="/login" className="text-navy font-semibold hover:underline">{t('nav.login')}</Link>
            </p>
          </div>

          <div className="text-center mt-6 text-[10px] text-slate-400">
            {t('register.security')}
          </div>
        </div>
      </div>

      {/* Right: Visual Panel */}
      <div className="hidden lg:flex flex-1 relative overflow-hidden items-center justify-center">
        <img src={IMAGES.railway} alt={t('img.railway')} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy/85 via-navy/70 to-navy/90"></div>

        <div className="relative z-10 text-center px-12 max-w-md">
          <img src={IMAGES.chakra} alt={t('img.ashokaChakra')} className="w-20 h-20 mx-auto mb-6 opacity-90" />
          <h2 className="text-3xl font-extrabold text-white mb-2 font-gov-serif">{lang === 'hi' ? BRANDING.nameHindi : BRANDING.name}</h2>
          <p className="text-white/50 text-[11px] font-semibold uppercase tracking-[0.16em] mb-4">
            {lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry} · {lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}
          </p>
          <p className="text-white/60 text-sm leading-relaxed mb-8">
            {t('register.visualDesc')}
          </p>
          <div className="space-y-3 text-left">
            {[
              'register.benefit.submit',
              'register.benefit.track',
              'register.benefit.monitor',
              'register.benefit.secure',
            ].map((bk, i) => (
              <div key={i} className="flex items-center gap-3 text-white/70 text-sm">
                <svg className="w-4 h-4 text-green shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                {t(bk)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
