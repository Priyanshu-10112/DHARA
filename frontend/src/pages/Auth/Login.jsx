import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { APP_NAME, BRANDING } from '../../config/env';
import { IMAGES } from '../../config/images';
import { ROLE_DASHBOARD } from '../../mock/users';
import { storeDemoUser } from '../../services/demoUserStorage';
import { getDemoUsers, selectDemoUser } from '../../services/userService';
import { useLanguage } from '../../components/i18n/LanguageProvider';
import {
  IconFactory, IconFileText, IconBuilding, IconMap, IconBuilding2,
  IconSettings, IconBarChart
} from '../../components/ui/Icons';

const ROLES = [
  { value: 'citizen', label: 'Citizen', fullKey: 'login.role.citizen.full', descKey: 'login.role.citizen.desc', icon: <IconMap size={22} /> },
  { value: 'lrb',      label: 'LRB',      fullKey: 'login.role.lrb.full',      descKey: 'login.role.lrb.desc',      icon: <IconFactory size={22} /> },
  { value: 'lao',      label: 'LAO',       fullKey: 'login.role.lao.full',      descKey: 'login.role.lao.desc',      icon: <IconFileText size={22} /> },
  { value: 'district', label: 'District',  fullKey: 'login.role.district.full', descKey: 'login.role.district.desc', icon: <IconBuilding size={22} /> },
  { value: 'state',    label: 'State',     fullKey: 'login.role.state.full',    descKey: 'login.role.state.desc',    icon: <IconMap size={22} /> },
  { value: 'central',  label: 'Central',   fullKey: 'login.role.central.full',  descKey: 'login.role.central.desc',  icon: <IconBuilding2 size={22} /> },
  { value: 'rr',       label: 'R&R Auth',  fullKey: 'login.role.rr.full',       descKey: 'login.role.rr.desc',       icon: <IconBuilding2 size={22} /> },
  { value: 'pia',      label: 'PIA',       fullKey: 'login.role.pia.full',      descKey: 'login.role.pia.desc',      icon: <IconSettings size={22} /> },
  { value: 'policy',   label: 'Policy',    fullKey: 'login.role.policy.full',   descKey: 'login.role.policy.desc',   icon: <IconBarChart size={22} /> },
];

export default function Login() {
  const navigate = useNavigate();
  const [role, setRole] = useState('lrb');
  const [userId, setUserId] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { t, lang } = useLanguage();

  useEffect(() => {
    const controller = new AbortController();
    getDemoUsers(controller.signal)
      .then(setCatalog)
      .catch(() => {
        if (!controller.signal.aborted) setError('login.demoLoadError');
      });
    return () => controller.abort();
  }, [attempt]);

  const available = catalog ? ROLES.filter((item) => catalog.users.some((user) => user.role === item.value)) : ROLES;
  const selected = available.find((item) => item.value === role) || available[0];
  const candidates = catalog?.users.filter((user) => user.role === selected?.value) || [];
  const user = candidates.find((candidate) => candidate.id === userId) || candidates[0];

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!user || loading) return;
    setLoading(true);
    setError('');
    try {
      const identity = await selectDemoUser(user);
      storeDemoUser(identity);
      navigate(ROLE_DASHBOARD[identity.role] || '/');
    } catch {
      setError('login.demoSelectError');
    } finally {
      setLoading(false);
    }
  };

  const retry = () => {
    setError('');
    setCatalog(null);
    setAttempt((previous) => previous + 1);
  };

  return (
    <div className="min-h-[80vh] flex">
      {/* ── Left: Form ── */}
      <div className="flex-1 flex items-center justify-center px-4 py-12 bg-slate-50">
        <div className="w-full max-w-lg">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-slate-400 text-xs mb-6">
            <Link to="/" className="hover:text-navy transition">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-navy">{t('nav.login')}</span>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 relative overflow-hidden">
            {/* Tricolor accent */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-saffron via-white to-green"></div>

            {/* Header */}
            <div className="text-center mb-6 pt-2">
              <img src={IMAGES.dharaLogo} alt="DHARA" className="h-20 w-auto object-contain mx-auto mb-4" />
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.14em] mb-1">
                {BRANDING.govtHindi} · {BRANDING.govt}
              </p>
              <h1 className="text-xl font-extrabold text-slate-900 font-gov-serif">{t('login.signIn', { app: APP_NAME })}</h1>
              <p className="text-sm text-slate-500 mt-1">{lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}, {lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry}</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              {/* Role Grid — 4×2 */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-3">{t('login.selectRole')}</label>
                <div className="grid grid-cols-4 gap-2">
                  {available.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      disabled={loading || !catalog}
                      aria-pressed={selected?.value === r.value}
                      onClick={() => {
                        setRole(r.value);
                        setUserId(null);
                        setError('');
                      }}
                      className={`p-2.5 rounded-xl border-2 text-center transition-all ${
                        selected?.value === r.value
                          ? 'border-navy bg-navy/5 shadow-md'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className={`w-9 h-9 mx-auto mb-1 flex items-center justify-center ${selected?.value === r.value ? 'text-navy' : 'text-slate-400'}`}>
                        {r.icon}
                      </div>
                      <span className={`text-[10px] font-bold block leading-tight ${selected?.value === r.value ? 'text-navy' : 'text-slate-600'}`}>
                        {r.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {['lao','district','state','rr'].includes(role) && <label className="block text-sm">{lang === 'hi' ? 'राज्य' : 'State'}
                <select className="block w-full border p-2 rounded" value={state} onChange={e => { setState(e.target.value); setDistrict(DISTRICTS.find(d => d.state === e.target.value)?.name || ''); }}>
                  {STATES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
                </select></label>}
              {['lao','district'].includes(role) && <label className="block text-sm">{lang === 'hi' ? 'जिला' : 'District'}
                <select required className="block w-full border p-2 rounded" value={district} onChange={e => setDistrict(e.target.value)}>
                  {DISTRICTS.filter(d => d.state === state).map(d => <option key={d.code}>{d.name}</option>)}
                </select></label>}
              {['pia','lrb'].includes(role) && <label className="block text-sm">{lang === 'hi' ? 'संगठन' : 'Organisation'}
                <select className="block w-full border p-2 rounded" value={org || base.org} onChange={e => setOrg(e.target.value)}>
                  {offices.map(o => <option key={o}>{o}</option>)}
                </select></label>}
              {role === 'lao' && <label className="block text-sm">{t('work.assign')}<select className="block border p-2 w-full" value={desk} onChange={e=>setDesk(e.target.value)}><option value="primary">{t('work.lead')}</option><option value="deputy">{t('work.deputy')}</option></select></label>}
              {/* Selected role info strip */}
              {selected && (
                <div className="bg-navy/5 border border-navy/10 rounded-lg p-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-navy/10 flex items-center justify-center text-navy">{selected.icon}</div>
                  <div>
                    <p className="text-sm font-bold text-navy">{lang === 'en' && user ? user.fullRole : t(selected.fullKey)}</p>
                    <p className="text-xs text-slate-500">{t(selected.descKey)}</p>
                    {user && <p className="text-xs text-navy mt-1">{user.name}</p>}
                  </div>
                </div>
              )}

              {candidates.length > 1 && (
                <label className="block text-sm font-semibold text-slate-700">
                  {t('login.demoChooseUser')}
                  <select
                    className="input-gov w-full mt-1"
                    value={user?.id}
                    disabled={loading}
                    onChange={(event) => setUserId(candidates.find((item) => String(item.id) === event.target.value)?.id)}
                  >
                    {candidates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
              )}

              {error && (
                <div role="alert" className="text-xs text-red-700">
                  {t(error)}{' '}
                  <button type="button" onClick={retry} className="underline font-semibold">{t('login.demoRetry')}</button>
                </div>
              )}
              {!catalog && !error && <p role="status" className="text-xs text-slate-500">{t('login.demoLoading')}</p>}
              {catalog?.users.length === 0 && <p role="status" className="text-xs text-slate-500">{t('login.demoEmpty')}</p>}
              {catalog?.offline && (
                <p role="status" className="text-xs text-slate-500">
                  {t('login.demoOffline')}{' '}
                  <button type="button" onClick={retry} className="underline font-semibold">{t('login.demoRetry')}</button>
                </p>
              )}

              <button
                type="submit"
                disabled={!user || loading}
                aria-busy={loading}
                className="w-full btn-gov-primary !text-sm !py-3 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    {t('login.signingIn')}
                  </>
                ) : (
                  <>
                    {selected ? t('login.continueAs', { role: selected.label }) : t('login.selectRole')}
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-slate-400 mt-6">

              <Link to="/register" className="text-navy font-semibold hover:underline">{t('nav.register')}</Link>
            </p>
          </div>

        </div>
      </div>

      {/* ── Right: Visual Panel ── */}
      <div className="hidden lg:flex flex-1 relative overflow-hidden items-center justify-center">
        <img src={IMAGES.farmlandVillage} alt={t('img.farmland')} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy/85 via-navy/70 to-navy/90" />
        <div className="absolute w-[500px] h-[500px] rounded-full border border-white/[0.04] pointer-events-none" />

        <div className="relative z-10 text-center px-12 max-w-md">
          <img src={IMAGES.dharaLogo} alt="DHARA" className="h-24 w-auto mx-auto mb-6 opacity-95" />
          <h2 className="text-3xl font-extrabold text-white mb-2 font-gov-serif">{lang === 'hi' ? BRANDING.nameHindi : BRANDING.name}</h2>
          <p className="text-white/50 text-[11px] font-semibold uppercase tracking-[0.16em] mb-4">
            {lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry} · {lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}
          </p>
          <p className="text-white/60 text-sm leading-relaxed mb-8">
            {t('login.panelDesc')}
          </p>
          <div className="grid grid-cols-2 gap-2 text-left">
            {ROLES.map((r) => (
              <div key={r.value} className="flex items-center gap-2 text-white/70 text-xs">
                <div className="w-5 h-5 flex items-center justify-center">{r.icon}</div>
                <span>{r.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
