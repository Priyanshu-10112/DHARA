import { useCases } from '../../services/useCases';
import { Link } from 'react-router-dom';
import { APP_NAME, USE_APPLICATION_API } from '../../config/env';
import { IMAGES } from '../../config/images';
import Img from '../../components/ui/Img';
import { noticesForApp, NOTICE_TYPE_KEY } from '../../mock/notifications';
import { useLanguage } from '../../components/i18n/LanguageProvider';
import {
  IconBuilding, IconMapPin, IconFileText, IconRuler, IconSearch,
  IconScroll, IconCoins, IconBuilding2, IconCheckCircle, IconFactory, IconHardHat,
  IconGavel, IconUsers, IconMap, IconGlobe, IconMail,
  IconBell, IconMessageBubble, IconLayers
} from '../../components/ui/Icons';
import { BRANDING } from '../../config/env';

/* ═══════════════════════════════════════════════════
   DHARA — Digital Hub for Acquisition, Rehabilitation & Administration
   ═══════════════════════════════════════════════════ */

export default function Home() {
  const projects = useCases(false);
  const notices = projects.flatMap(noticesForApp).filter(n => ['Published','Approved','Executed','In Effect'].includes(n.status)).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  const { t, lang } = useLanguage();

  const features = [
    {
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
      ),
      titleKey: 'home.features.submit.title',
      descKey: 'home.features.submit.desc',
      link: '/apply',
      color: 'bg-saffron/10 text-saffron',
      accent: 'group-hover:border-saffron/30',
    },
    {
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
      ),
      titleKey: 'home.features.tracking.title',
      descKey: 'home.features.tracking.desc',
      link: '/track',
      color: 'bg-blue-500/10 text-blue-600',
      accent: 'group-hover:border-blue-500/30',
    },
    {
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
      ),
      titleKey: 'home.features.gis.title',
      descKey: 'home.features.gis.desc',
      link: '/map',
      color: 'bg-green/10 text-green',
      accent: 'group-hover:border-green/30',
    },
    {
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
      ),
      titleKey: 'home.features.compensation.title',
      descKey: 'home.features.compensation.desc',
      link: '/track',
      color: 'bg-purple-500/10 text-purple-600',
      accent: 'group-hover:border-purple-500/30',
    },
  ];

  const howItWorks = [
    { step: '01', titleKey: 'home.process.s1.title', descKey: 'home.process.s1.desc', image: IMAGES.parliament, captionKey: 'home.process.s1.caption' },
    { step: '02', titleKey: 'home.process.s2.title', descKey: 'home.process.s2.desc', image: IMAGES.paddy, captionKey: 'home.process.s2.caption' },
    { step: '03', titleKey: 'home.process.s3.title', descKey: 'home.process.s3.desc', image: IMAGES.indiaGate, captionKey: 'home.process.s3.caption' },
    { step: '04', titleKey: 'home.process.s4.title', descKey: 'home.process.s4.desc', image: IMAGES.tehriDam, captionKey: 'home.process.s4.caption' },
  ];

  const stats = [
    { value: new Set(projects.map(a=>a.state)).size, labelKey: 'home.stats.statesLabel', subKey: 'home.stats.statesSub', icon: <IconMap size={20} /> },
    { value: new Set(projects.map(a=>a.district)).size, labelKey: 'home.stats.districtsLabel', subKey: 'home.stats.districtsSub', icon: <IconBuilding size={20} /> },
    { value: '11', labelKey: 'home.stats.stagesLabel', subKey: 'home.stats.stagesSub', icon: <IconFileText size={20} /> },
    { value: '8', labelKey: 'home.stats.stakeholdersLabel', subKey: 'home.stats.stakeholdersSub', icon: <IconUsers size={20} /> },
  ];

  const stakeholders = [
    { nameKey: 'home.stakeholders.lrb', icon: <IconFactory size={24} />, descKey: 'home.stakeholders.lrb.desc' },
    { nameKey: 'home.stakeholders.lao', icon: <IconHardHat size={24} />, descKey: 'home.stakeholders.lao.desc' },
    { nameKey: 'home.stakeholders.district', icon: <IconFileText size={24} />, descKey: 'home.stakeholders.district.desc' },
    { nameKey: 'home.stakeholders.state', icon: <IconBuilding size={24} />, descKey: 'home.stakeholders.state.desc' },
    { nameKey: 'home.stakeholders.central', icon: <IconBuilding2 size={24} />, descKey: 'home.stakeholders.central.desc' },
    { nameKey: 'home.stakeholders.rr', icon: <IconMapPin size={24} />, descKey: 'home.stakeholders.rr.desc' },
    { nameKey: 'home.stakeholders.pia', icon: <IconGlobe size={24} />, descKey: 'home.stakeholders.pia.desc' },
    { nameKey: 'home.stakeholders.policy', icon: <IconUsers size={24} />, descKey: 'home.stakeholders.policy.desc' },
  ];

  const stateCoverage = [
    { name: 'Madhya Pradesh', portal: 'LACRRIS + Bhulekh', status: 'planned', districts: 52 },
    { name: 'Karnataka', portal: 'LACRRIS + Bhoomi', status: 'planned', districts: 31 },
    { name: 'Andhra Pradesh', portal: 'LACRRIS + Dharani', status: 'planned', districts: 26 },
    { name: 'Telangana', portal: 'LACRRIS + Dharani', status: 'planned', districts: 33 },
    { name: 'Maharashtra', portal: 'LACRRIS + Satbara', status: 'planned', districts: 36 },
    { name: 'Rajasthan', portal: 'LACRRIS + Apna Khata', status: 'planned', districts: 33 },
    { name: 'Uttar Pradesh', portal: 'LACRRIS + UP Bhulekh', status: 'planned', districts: 75 },
    { name: 'Tamil Nadu', portal: 'LACRRIS + Patta Chitta', status: 'planned', districts: 38 },
  ];

  const stagesList = [
    { stage: 1, icon: <IconFactory size={20} />, owner: 'PIA', time: 'Day 0' },
    { stage: 2, icon: <IconMapPin size={20} />, owner: 'Survey Team', time: '30 days' },
    { stage: 3, icon: <IconFileText size={20} />, owner: 'SIA Expert', time: '60 days' },
    { stage: 4, icon: <IconMail size={20} />, owner: 'Collector', time: 'Section 11' },
    { stage: 5, icon: <IconGavel size={20} />, owner: 'LAO', time: '30 days' },
    { stage: 6, icon: <IconRuler size={20} />, owner: 'LAO', time: 'Section 19' },
    { stage: 7, icon: <IconSearch size={20} />, owner: 'FVO', time: '15 days' },
    { stage: 8, icon: <IconScroll size={20} />, owner: 'Collector', time: '30 days' },
    { stage: 9, icon: <IconCoins size={20} />, owner: 'Finance', time: '30 days' },
    { stage: 10, icon: <IconBuilding2 size={20} />, owner: 'R&R Authority', time: '60 days' },
    { stage: 11, icon: <IconCheckCircle size={20} />, owner: 'PIA', time: 'Section 38' },
  ];

  const services = [
    { icon: <IconSearch size={22} />, titleKey: 'home.services.track.title', descKey: 'home.services.track.desc', to: '/track', tone: 'bg-saffron/10 text-saffron-dark' },
    { icon: <IconFileText size={22} />, titleKey: 'home.services.submit.title', descKey: 'home.services.submit.desc', to: '/login', tone: 'bg-navy/10 text-navy' },
    { icon: <IconMap size={22} />, titleKey: 'home.services.gis.title', descKey: 'home.services.gis.desc', to: '/map', tone: 'bg-green/10 text-green-dark' },
    { icon: <IconCoins size={22} />, titleKey: 'home.services.compensation.title', descKey: 'home.services.compensation.desc', to: '/track', tone: 'bg-purple-500/10 text-purple-600' },
    { icon: <IconBell size={22} />, titleKey: 'home.services.notices.title', descKey: 'home.services.notices.desc', to: '/notifications', tone: 'bg-amber-100 text-amber-700' },
    { icon: <IconMessageBubble size={22} />, titleKey: 'home.services.grievance.title', descKey: 'home.services.grievance.desc', to: USE_APPLICATION_API ? '/grievances' : '/help', tone: 'bg-red-50 text-red-500' },
    { icon: <IconLayers size={22} />, titleKey: 'home.services.records.title', descKey: 'home.services.records.desc', to: '/map', tone: 'bg-sky-50 text-sky-600' },
    { icon: <IconUsers size={22} />, titleKey: 'home.services.officer.title', descKey: 'home.services.officer.desc', to: '/login', tone: 'bg-slate-100 text-slate-600' },
  ];

  return (
    <div>
      {/* ══════ NOTICE TICKER ══════ */}
      <div className="notice-bar" aria-label={t('a11y.latestNotifications')}>
        <div className="px-4 sm:px-6 lg:px-8 notice-bar-inner">
          <span className="notice-bar-label">{t('home.latestUpdates')}</span>
          <div className="notice-ticker overflow-hidden flex-1">
            <div className="track whitespace-nowrap">
              {notices.slice(0, 6).map((n) => (
                <Link key={n.id} to={`/track/${n.appId}`} className="ticker-item">
                  <span className="font-bold">{t(`notifications.type.${NOTICE_TYPE_KEY[n.type] || ''}`)}</span>
                  {n.projectName}
                </Link>
              ))}
            </div>
          </div>
          <Link to="/notifications" className="notice-bar-all">{t('home.allNotifications')}</Link>
        </div>
      </div>

      {/* ══════ HERO SECTION ══════ */}
      <section className="relative gradient-hero overflow-hidden min-h-[520px] flex items-center noise-overlay">
        <Img
          src={IMAGES.farmlandTargaon9}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/85 to-navy/60"></div>
        <Img
          src={IMAGES.chakra}
          alt=""
          className="absolute right-[-60px] top-1/2 -translate-y-1/2 w-[380px] h-[380px] opacity-[0.06] pointer-events-none animate-[spin_120s_linear_infinite]"
        />
        <div className="absolute right-[-120px] top-1/2 -translate-y-1/2 w-[450px] h-[450px] rounded-full border-[1.5px] border-white/[0.04] pointer-events-none"></div>
        <div className="absolute right-[-80px] top-1/2 -translate-y-1/2 w-[370px] h-[370px] rounded-full border-[1px] border-white/[0.03] pointer-events-none"></div>
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '24px 24px' }}></div>

        <div className="px-4 sm:px-6 lg:px-8 py-20 relative z-10 w-full">
          <div className="flex flex-col lg:flex-row items-start justify-between gap-10">
            <div className="max-w-3xl lg:w-3/5">
            <p className="text-white/50 text-[11px] font-semibold uppercase tracking-[0.18em] mb-2">
              {t('home.hero.preamble')}
            </p>
            <p className="text-white/70 text-sm mb-5">
              {lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry} &nbsp;·&nbsp; {lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}
            </p>

            <div className="flex items-center gap-4 mb-5">
              <img src={IMAGES.dharaLogo} alt="DHARA" className="h-20 sm:h-24 lg:h-28 w-auto object-contain drop-shadow-lg" />
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-extrabold text-white leading-[1.12] mb-5 font-gov-serif">
              {lang === 'hi' ? BRANDING.nameHindi : BRANDING.name}
              <span className="block text-saffron mt-1">{t('home.hero.heading')}</span>
            </h1>

            <p className="text-lg text-white/60 max-w-xl leading-relaxed mb-8">
              {t('home.hero.subtitle', { act: t('home.hero.act') })}
            </p>

            <div className="flex flex-wrap gap-4">
              <Link to="/notifications" className="btn-gov-saffron inline-flex items-center gap-2 !text-base !py-3.5 !px-8">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
                {t('nav.notifications')}
              </Link>
              <Link to="/map" className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm py-3.5 px-8 rounded-lg transition-all backdrop-blur-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
                {t('nav.map')}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-6 mt-10 pt-8 border-t border-white/10">
              {[
                { key: 'LARR Act 2013' },
                { key: 'home.hero.ulpin' },
                { key: 'home.hero.encrypted' },
                { key: 'home.hero.states' },
              ].map((badge) => (
                <div key={badge.key} className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-green" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                  <span className="text-white/50 text-xs">{t(badge.key)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Live preview card */}
          <div className="lg:w-2/5 hidden lg:block animate-fade-in-up">
            <div className="glass rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green animate-pulse"></span>
                  <span className="text-white text-xs font-bold uppercase tracking-wider">{t('home.hero.liveDistrict')}</span>
                </div>
                <span className="text-white/40 text-[10px]">{t('home.hero.live')}</span>
              </div>

              <div className="p-5 space-y-4">
                <div className="relative h-28 rounded-xl overflow-hidden">
                  <Img src={IMAGES.farmlandVillage} alt={t('img.acquisitionSite')} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/80 to-transparent"></div>
                  <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white">
                    <span className="text-xs font-bold">NH-46 Widening Project</span>
                    <span className="text-[9px] bg-green/90 rounded px-1.5 py-0.5 font-bold">{t('home.hero.onTrack')}</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-white/60 mb-1.5">
                    <span>{t('home.hero.stageOf', { n: 5 })}</span>
                    <span>{t('home.stage.5')}</span>
                  </div>
                  <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full w-[45%] bg-gradient-to-r from-saffron to-green rounded-full"></div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { v: '1,820', lKey: 'home.hero.acres' },
                    { v: '₹9.4K Cr', lKey: 'home.hero.released' },
                    { v: '0', lKey: 'home.hero.overdue' },
                  ].map((s) => (
                    <div key={s.lKey} className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-center">
                      <div className="text-base font-extrabold text-white">{s.v}</div>
                      <div className="text-[9px] text-white/50 uppercase tracking-wider">{t(s.lKey)}</div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-white/60">
                    <span className="font-bold uppercase tracking-wider">{t('home.hero.latestNotice')}</span>
                    <Link to="/notifications" className="text-saffron font-bold hover:underline">{t('home.hero.allNotices')}</Link>
                  </div>
                  {notices.slice(0, 2).map((n) => (
                    <Link key={n.id} to={`/track/${n.appId}`} className="block text-[10px] text-white/70 hover:text-white truncate transition">
                      <span className="text-saffron font-bold">{n.section}</span> · {n.projectName}
                    </Link>
                  ))}
                </div>

                <Link to="/map" className="w-full inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold py-2.5 rounded-lg transition">
                  <IconMap size={14} /> {t('home.hero.openMap')}
                </Link>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      <div className="section-divider"></div>

      {/* ══════ STATS SECTION ══════ */}
      <section className="py-16 bg-white relative">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {stats.map((stat, i) => (
              <div key={i} className="text-center p-4 animate-fade-in-up relative" style={{ animationDelay: `${i * 0.08}s` }}>
                <div className="text-navy mb-2">{stat.icon}</div>
                <div className="text-3xl lg:text-4xl font-extrabold text-navy mb-1">{stat.value}</div>
                <div className="text-sm font-semibold text-slate-700">{t(stat.labelKey)}</div>
                <div className="text-xs text-slate-400 mt-0.5">{t(stat.subKey)}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ CITIZEN SERVICES ══════ */}
      <section className="py-14 bg-slate-50">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8 gap-4 flex-wrap">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-navy/10 text-navy text-xs font-semibold mb-2 uppercase tracking-wider">{t('home.services.badge')}</span>
              <h2 className="text-2xl lg:text-3xl font-extrabold text-slate-900">{t('home.services.heading')}</h2>
            </div>
            <Link to="/help" className="text-sm font-semibold text-navy hover:underline">{t('home.services.howTo')}</Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {services.map((s, i) => (
              <Link key={s.titleKey} to={s.to} className="card-gov p-5 group relative overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all animate-fade-in-up" style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-saffron via-white to-green opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className={`w-11 h-11 rounded-lg ${s.tone} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>{s.icon}</div>
                <h3 className="text-sm font-bold text-slate-900 mb-1 group-hover:text-navy transition-colors">{t(s.titleKey)}</h3>
                <p className="text-[11px] text-slate-500 leading-relaxed">{t(s.descKey)}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ FEATURES SECTION ══════ */}
      <section className="py-16 bg-white">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-navy/10 text-navy text-xs font-semibold mb-3 uppercase tracking-wider">{t('home.features.badge')}</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mb-3">{t('home.features.heading')}</h2>
            <p className="text-slate-500 max-w-xl mx-auto">{t('home.features.subtitle')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => (
              <Link
                key={f.titleKey}
                to={f.link}
                className={`card-gov p-6 group animate-fade-in-up ${f.accent}`}
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className={`w-12 h-12 rounded-xl ${f.color} flex items-center justify-center mb-4 transition-transform group-hover:scale-110`}>
                  {f.icon}
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2 group-hover:text-navy transition-colors">{t(f.titleKey)}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{t(f.descKey)}</p>
                <div className="mt-4 flex items-center gap-1 text-navy text-xs font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  {t('common.learnMore')} <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ HOW IT WORKS ══════ */}
      <section className="py-16 bg-slate-50">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-saffron/10 text-saffron-dark text-xs font-semibold mb-3 uppercase tracking-wider">{t('home.process.badge')}</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mb-3">{t('home.process.heading')}</h2>
            <p className="text-slate-500 max-w-xl mx-auto">{t('home.process.subtitle')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {howItWorks.map((step, i) => (
              <div key={i} className="relative animate-fade-in-up" style={{ animationDelay: `${i * 0.1}s` }}>
                {i < howItWorks.length - 1 && (
                  <div className="hidden lg:block absolute top-8 left-[58%] w-[84%] h-[2px] bg-gradient-to-r from-navy/20 to-transparent z-0"></div>
                )}
                <div className="relative z-10 card-gov overflow-hidden group">
                  <div className="relative h-36 overflow-hidden">
                    <Img src={step.image} alt={t(step.titleKey)} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/10 to-transparent"></div>
                    <div className="absolute top-3 left-3 w-9 h-9 rounded-xl bg-saffron text-white flex items-center justify-center text-sm font-extrabold shadow-lg">
                      {step.step}
                    </div>
                    <span className="absolute bottom-2 left-3 text-white/80 text-[10px] font-semibold uppercase tracking-wider">{t(step.captionKey)}</span>
                  </div>
                  <div className="p-4">
                    <h3 className="text-base font-bold text-slate-900 mb-1.5 group-hover:text-navy transition-colors">{t(step.titleKey)}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{t(step.descKey)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ STAKEHOLDERS ══════ */}
      <section className="py-16 bg-navy relative overflow-hidden noise-overlay">
        <div className="absolute top-10 right-10 w-64 h-64 rounded-full border border-white/[0.03] pointer-events-none"></div>
        <div className="absolute bottom-10 left-10 w-48 h-48 rounded-full border border-white/[0.03] pointer-events-none"></div>

        <div className="px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-white/70 text-xs font-semibold mb-3 uppercase tracking-wider">{t('home.stakeholders.badge')}</span>
            <h2 className="text-3xl font-extrabold text-white mb-3">{t('home.stakeholders.heading')}</h2>
            <p className="text-white/50 max-w-xl mx-auto">{t('home.stakeholders.subtitle')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {stakeholders.map((s, i) => (
              <div key={i} className="glass rounded-xl p-5 animate-fade-in-up hover:bg-white/[0.12] transition-all" style={{ animationDelay: `${i * 0.08}s` }}>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white shrink-0">{s.icon}</div>
                  <div>
                    <h3 className="text-white font-semibold text-sm mb-1">{t(s.nameKey)}</h3>
                    <p className="text-white/50 text-xs leading-relaxed">{t(s.descKey)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ 11 STAGES SECTION ══════ */}
      <section className="py-16 bg-white">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-green/10 text-green-dark text-xs font-semibold mb-3 uppercase tracking-wider">{t('home.pipeline.badge')}</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mb-3">{t('home.pipeline.heading')}</h2>
            <p className="text-slate-500 max-w-xl mx-auto">{t('home.pipeline.subtitle')}</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stagesList.map((s) => (
                <div key={s.stage} className="flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition group">
                  <div className="w-10 h-10 rounded-lg bg-navy/5 flex items-center justify-center shrink-0 group-hover:bg-navy/10 transition text-navy">
                    {s.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-navy bg-navy/5 rounded px-1.5 py-0.5">#{s.stage}</span>
                      <span className="text-sm font-semibold text-slate-800 truncate">{t(`home.stage.${s.stage}`)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                      <span>{s.owner}</span>
                      <span>·</span>
                      <span className="text-green font-medium">{s.time}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══════ STATE COVERAGE ══════ */}
      <section className="py-16 bg-slate-50">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 text-xs font-semibold mb-3 uppercase tracking-wider">{t('home.coverage.badge')}</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mb-3">{t('home.coverage.heading')}</h2>
            <p className="text-slate-500 max-w-xl mx-auto">{t('home.coverage.subtitle')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stateCoverage.map((s, i) => (
              <div key={i} className="card-gov p-5 animate-fade-in-up" style={{ animationDelay: `${(i % 4) * 0.08}s` }}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-900">{s.name}</h3>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                    s.status === 'live' ? 'bg-green/10 text-green' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {t('common.soon')}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-2">{t('home.coverage.portal')}: <span className="font-medium text-slate-700">{s.portal}</span></p>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /></svg>
                  {t('home.coverage.districts', { n: s.districts })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════ CTA BANNER ══════ */}
      <section className="py-16 bg-gradient-to-br from-navy via-navy-light to-navy relative overflow-hidden">
        <Img src={IMAGES.farmlandVillage} alt="" className="absolute inset-0 w-full h-full object-cover opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-br from-navy/85 via-navy-light/80 to-navy/85"></div>
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '32px 32px' }}></div>
        <div className="absolute right-[-100px] top-1/2 -translate-y-1/2 w-[350px] h-[350px] rounded-full border border-white/[0.05] pointer-events-none"></div>

        <div className="px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <h2 className="text-3xl lg:text-4xl font-extrabold text-white mb-4">{t('home.cta.heading')}</h2>
          <p className="text-white/60 max-w-lg mx-auto mb-8">{t('home.cta.subtitle')}</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/notifications" className="btn-gov-saffron !text-base !py-3.5 !px-10">
              {t('nav.notifications')}
            </Link>
            <Link to="/map" className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-base py-3.5 px-10 rounded-lg transition-all">
              {t('nav.map')}
            </Link>
          </div>

          <div className="flex flex-wrap justify-center gap-6 mt-10 pt-8 border-t border-white/10">
            {['LARR Act 2013', 'DILRMP Compliant', 'ULPIN Enabled', 'NGDRS Integrated'].map((badge) => (
              <span key={badge} className="text-white/30 text-xs flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green/60"></span>
                {badge}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
