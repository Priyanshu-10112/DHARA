import { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { BRANDING, APP_NAME, USE_APPLICATION_API, WORKFLOW_REVIEW_ROLES } from '../../config/env';
import { IMAGES } from '../../config/images';
import { GRIEVANCE_OFFICER_ROLES } from '../../services/grievanceService';
import { ROLE_DASHBOARD } from '../../mock/users';
import { storeDemoUser } from '../../services/demoUserStorage';
import { useLanguage } from '../i18n/LanguageProvider';
import { IconSearch, IconLogOut, IconX, IconBell, IconGlobe } from '../ui/Icons';

// Extra nav links per official stakeholder role (LARR Act)
const APPLY_ROLES = ['lrb', 'pia'];        // agencies that submit acquisition proposals
const OFFICER_ROLES = USE_APPLICATION_API ? WORKFLOW_REVIEW_ROLES : ['lao', 'district']; // officers who process cases
const ADMIN_ROLES = ['central', 'policy']; // national-level analytics roles
const EW_ROLES = ['lao', 'district', 'state', 'central', 'policy']; // roles that see Early Warning

const navLinkClass = ({ isActive }) =>
  `px-3.5 py-2 text-[13px] font-semibold tracking-wide transition-all duration-200 ${
    isActive
      ? 'text-saffron bg-white/10 border-b-2 border-saffron'
      : 'text-white/85 hover:text-white hover:bg-white/10 border-b-2 border-transparent'
  }`;

export default function Navbar({ user }) {
  const grievanceLink = user?.role === 'citizen' ? '/dashboard/citizen'
    : GRIEVANCE_OFFICER_ROLES.includes(user?.role) ? '/grievances' : '/grievances/track';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [q, setQ] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, lang, toggle } = useLanguage();

  // Pre-fill search bar from URL ?q= param (e.g. when navigating back from /track?q=...)
  useEffect(() => {
    const urlQ = searchParams.get('q');
    if (urlQ) setQ(urlQ);
  }, [searchParams]);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });

  const handleSearch = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/track?q=${encodeURIComponent(q.trim())}` : '/track');
    setQ('');
  };

  const handleLogout = () => {
    storeDemoUser(null);
    setMobileOpen(false);
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-50 shadow-md shadow-navy/5">
      {/* ── Tier 0 · Tricolor strip ── */}
      <div className="h-1.5 w-full bg-gradient-to-r from-saffron via-white to-green" />

      {/* ── Tier 1 · Utility bar ── */}
      <div className="bg-navy text-white/75 text-[11px]">
        <div className="px-4 sm:px-6 lg:px-8 flex items-center justify-between h-8">
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-white/45 tracking-widest uppercase">
              {lang === 'hi' ? `${BRANDING.govtHindi} · ${BRANDING.departmentHindi}` : `${BRANDING.govt} · ${BRANDING.department}`}
            </span>
            <span className="hidden md:inline">{today}</span>
          </div>
          <div className="flex items-center gap-3">
            <button className="hover:text-white transition text-[10px] flex items-center gap-1" title={t('nav.skipToContent')}>
              <a href="#main" className="hover:text-white transition flex items-center gap-1">{t('nav.skipToContent')}</a>
            </button>
            <span className="text-white/25">|</span>
            <button className="hover:text-white transition text-[10px] flex items-center gap-1" title={t('a11y.increaseFont')}>A<sup>+</sup></button>
            <button className="hover:text-white transition text-[10px] flex items-center gap-1" title={t('a11y.decreaseFont')}>A<sup>-</sup></button>
            <span className="text-white/25 hidden sm:inline">|</span>
            <span className="hidden sm:flex items-center gap-1.5 cursor-pointer" title={t('a11y.screenReader')}>
              <span className="text-white/45">{t('a11y.screenReader')}</span>
            </span>
            <span className="text-white/25">|</span>
            <button
              onClick={toggle}
              className="flex items-center gap-1.5 text-white cursor-pointer hover:text-saffron transition font-semibold"
              title={lang === 'hi' ? 'Switch to English' : 'हिंदी पर जाएँ'}
            >
              <IconGlobe size={12} />
              {lang === 'hi' ? 'English' : 'हिंदी'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Tier 2 · Main header (official) ── */}
      <div className="bg-white border-b border-slate-200">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-3.5 gap-4">
            {/* Emblem + Ministry block */}
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={IMAGES.emblem}
                alt={t('img.nationalEmblem')}
                className="w-12 h-12 object-contain shrink-0"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <div className="min-w-0 leading-tight">
                <p className="font-gov-serif text-navy font-bold text-[13px] sm:text-sm tracking-[0.02em]">
                  {lang === 'hi' ? BRANDING.govtHindi : BRANDING.govt}
                </p>
                <p className="text-slate-500 text-[11px] sm:text-xs font-semibold truncate">{lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry}</p>
                <p className="text-slate-400 text-[10px] sm:text-[11px] truncate">{lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}</p>
              </div>
            </div>

            {/* Brand wordmark + DHARA logo */}
            <div className="text-center hidden md:block">
              <Link to="/" className="group flex items-center gap-3">
                <img src={IMAGES.dharaLogo} alt="DHARA" className="h-14 lg:h-16 w-auto object-contain group-hover:scale-105 transition-transform" />
                <div className="text-left leading-tight">
                  <p className="font-gov-serif text-navy text-2xl lg:text-[26px] font-black tracking-tight group-hover:text-saffron-dark transition-colors leading-none">
                    {lang === 'hi' ? BRANDING.nameHindi : BRANDING.name}
                  </p>
                  <p className="font-gov-sans text-green text-[12px] lg:text-[13px] font-bold mt-1 leading-tight">{lang === 'hi' ? BRANDING.taglineHindi : BRANDING.tagline}</p>
                </div>
              </Link>
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-2 shrink-0">
              {user?.role ? (
                <div className="hidden sm:flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                  <div className="w-7 h-7 rounded-full bg-navy flex items-center justify-center text-white text-xs font-bold">
                    {user.name?.charAt(0) || 'U'}
                  </div>
                  <div className="text-left leading-tight">
                    <p className="text-navy text-xs font-bold leading-none">{user.name}</p>
                    <p className="text-slate-400 text-[10px] uppercase tracking-wide leading-tight">{user.role}</p>
                  </div>
                  <button onClick={handleLogout} className="ml-1 text-slate-400 hover:text-red-600 transition" title={t('a11y.logout')}>
                    <IconLogOut size={14} />
                  </button>
                </div>
              ) : (
                <Link to="/login" className="btn-gov-saffron hidden sm:inline-flex items-center text-xs !py-2.5 !px-5">
                  {t('nav.login')}
                </Link>
              )}
              <span className="text-slate-200 hidden sm:inline">|</span>
              <Link to="/notifications" className="w-9 h-9 rounded-lg border border-slate-200 text-slate-500 hover:text-navy hover:border-navy flex items-center justify-center transition" title={t('a11y.notifications')}>
                <IconBell size={17} />
              </Link>


              {/* Mobile brand + toggle */}
              <Link to="/" className="md:hidden flex items-center gap-1.5 font-gov-serif text-navy text-lg font-black leading-none px-1">
                <img src={IMAGES.dharaLogo} alt="DHARA" className="h-8 w-auto object-contain" />
              </Link>
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="lg:hidden w-9 h-9 rounded-lg border border-slate-200 text-navy flex items-center justify-center transition"
                aria-label={t('a11y.menu')}
              >
                {mobileOpen ? (
                  <IconX size={18} />
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Tier 3 · Nav bar ── */}
      <div className="bg-navy border-b border-navy-dark">
        <div className="px-4 sm:px-6 lg:px-8">
          <nav className="hidden lg:flex items-center gap-0.5 h-11 overflow-x-auto">
            <NavLink to="/" className={navLinkClass} end>{t('nav.home')}</NavLink>
            <NavLink to="/about" className={navLinkClass}>{t('nav.about')}</NavLink>
            <NavLink to="/map" className={navLinkClass}>{t('nav.map')}</NavLink>
            <NavLink to="/track" className={navLinkClass}>{t('nav.track')}</NavLink>
            <NavLink to="/reports" className={navLinkClass}>{t('nav.reports')}</NavLink>
            <NavLink to="/notifications" className={navLinkClass}>{t('nav.notifications')}</NavLink>
            {USE_APPLICATION_API && <NavLink to={grievanceLink} className={navLinkClass}>{t('nav.grievances')}</NavLink>}
            {user?.role && (
              <>
                {ROLE_DASHBOARD[user.role] && (
                  <NavLink to={ROLE_DASHBOARD[user.role]} className={navLinkClass}>{t('nav.dashboard')}</NavLink>
                )}
                {APPLY_ROLES.includes(user.role) && (
                  <NavLink to="/apply" className={navLinkClass}>{t('nav.apply')}</NavLink>
                )}
                {OFFICER_ROLES.includes(user.role) && (
                  <NavLink to="/officer" className={navLinkClass}>{t('nav.officerPanel')}</NavLink>
                )}
                {ADMIN_ROLES.includes(user.role) && (
                  <NavLink to="/admin" className={navLinkClass}>{t('nav.adminPanel')}</NavLink>
                )}
                {/* Early Warning — internal operational tool, authenticated roles only */}
                {EW_ROLES.includes(user.role) && (
                  <NavLink to="/early-warning" className={navLinkClass}>⚡ {t('nav.earlyWarning')}</NavLink>
                )}
              </>
            )}
            <NavLink to="/help" className={navLinkClass}>{t('nav.help')}</NavLink>
            <NavLink to="/contact" className={navLinkClass}>{t('nav.contact')}</NavLink>

            {/* Search bar — inline right-aligned in nav */}
            <form onSubmit={handleSearch} className="ml-auto flex items-center gap-1 py-1.5 lg:py-0">
              <div className="flex items-center bg-white/10 rounded-md px-2.5 h-8 focus-within:bg-white/15 transition">
                <IconSearch size={14} className="text-white/50 shrink-0" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  type="text"
                  placeholder={t('common.searchPlaceholder')}
                  className="w-32 lg:w-44 bg-transparent text-white placeholder-white/40 text-xs outline-none ml-2"
                />
              </div>
            </form>
          </nav>
        </div>
      </div>

      {/* ── Mobile Menu ── */}
      {mobileOpen && (
        <div className="lg:hidden bg-navy border-t border-white/10 animate-fade-in-up">
          <nav className="px-4 py-4 flex flex-col gap-1">
            <NavLink to="/" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.home')}</NavLink>
            <NavLink to="/about" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.about')}</NavLink>
            <NavLink to="/map" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.map')}</NavLink>
            <NavLink to="/track" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.track')}</NavLink>
            <NavLink to="/reports" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.reports')}</NavLink>
            {USE_APPLICATION_API && <NavLink to={grievanceLink} onClick={() => setMobileOpen(false)}
              className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold">{t('nav.grievances')}</NavLink>}
            <NavLink to="/notifications" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.notifications')}</NavLink>
            {user?.role && (
              <>
                {ROLE_DASHBOARD[user.role] && (
                  <NavLink to={ROLE_DASHBOARD[user.role]} onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.dashboard')}</NavLink>
                )}
                {APPLY_ROLES.includes(user.role) && (
                  <NavLink to="/apply" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.apply')}</NavLink>
                )}
                {OFFICER_ROLES.includes(user.role) && (
                  <NavLink to="/officer" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.officerPanel')}</NavLink>
                )}
                {ADMIN_ROLES.includes(user.role) && (
                  <NavLink to="/admin" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.adminPanel')}</NavLink>
                )}
                {EW_ROLES.includes(user.role) && (
                  <NavLink to="/early-warning" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">⚡ {t('nav.earlyWarning')}</NavLink>
                )}
              </>
            )}
            <NavLink to="/help" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.help')}</NavLink>
            <NavLink to="/contact" onClick={() => setMobileOpen(false)} className="text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.contact')}</NavLink>
            <div className="border-t border-white/10 my-2"></div>
            {user?.role ? (
              <button onClick={handleLogout} className="text-left text-white/85 hover:text-white py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.logout')}</button>
            ) : (
              <Link to="/login" onClick={() => setMobileOpen(false)} className="text-saffron py-2.5 px-3 rounded-lg hover:bg-white/10 text-sm font-semibold transition">{t('nav.login')}</Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}