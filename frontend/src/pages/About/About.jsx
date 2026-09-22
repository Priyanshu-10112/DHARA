import { Link } from 'react-router-dom';
import { APP_NAME } from '../../config/env';
import { IMAGES } from '../../config/images';
import { useLanguage } from '../../components/i18n/LanguageProvider';
import {
  IconFactory, IconMapPin, IconFileText, IconMail, IconGavel,
  IconRuler, IconSearch, IconScroll, IconCoins, IconBuilding2,
  IconCheckCircle, IconEye, IconScale, IconShield, IconLayers,
} from '../../components/ui/Icons';

const nationalProgrammes = [
  {
    key: 'dilrmp',
    name: 'DILRMP',
  },
  {
    key: 'ulpin',
    name: 'ULPIN',
  },
  {
    key: 'larr',
    name: 'LARR Act',
  },
  {
    key: 'ngdrs',
    name: 'NGDRS',
  },
];

export default function About() {
  const { t } = useLanguage();

  const workflowStages = [
    { no: 1,  icon: <IconFactory size={20} /> },
    { no: 2,  icon: <IconMapPin size={20} /> },
    { no: 3,  icon: <IconFileText size={20} /> },
    { no: 4,  icon: <IconMail size={20} /> },
    { no: 5,  icon: <IconGavel size={20} /> },
    { no: 6,  icon: <IconRuler size={20} /> },
    { no: 7,  icon: <IconSearch size={20} /> },
    { no: 8,  icon: <IconScroll size={20} /> },
    { no: 9,  icon: <IconCoins size={20} /> },
    { no: 10, icon: <IconBuilding2 size={20} /> },
    { no: 11, icon: <IconCheckCircle size={20} /> },
  ];

  const values = [
    { key: 'transparency',  icon: <IconEye size={22} /> },
    { key: 'fair',          icon: <IconScale size={22} /> },
    { key: 'accountability',icon: <IconLayers size={22} /> },
    { key: 'integrity',     icon: <IconShield size={22} /> },
  ];

  return (
    <div>
      {/* ── Page Header ── */}
      <section className="relative gradient-navy overflow-hidden py-20 noise-overlay">
        <img src={IMAGES.farmlandVillage} alt={t('img.farmland')} className="absolute inset-0 w-full h-full object-cover opacity-15" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/70"></div>
        <div className="absolute right-[-80px] top-0 w-[350px] h-[350px] rounded-full border border-white/[0.05] pointer-events-none"></div>
        <div className="px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-4">
            <Link to="/" className="hover:text-white/70 transition">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-saffron/80">{t('about.breadcrumb')}</span>
          </div>
          <div className="flex items-start gap-6">
            <img src={IMAGES.chakra} alt="" className="w-16 h-16 opacity-30 mt-1 hidden lg:block" />
            <div>
              <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-3">{t('about.title', { app: APP_NAME })}</h1>
              <p className="text-white/60 max-w-2xl leading-relaxed">
                {t('about.heroDesc')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Mission / Vision ── */}
      <section className="py-16 bg-white">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-navy/10 text-navy text-xs font-semibold mb-3 uppercase tracking-wider">{t('about.purpose.badge')}</span>
              <h2 className="text-3xl font-extrabold text-slate-900 mb-4">{t('about.purpose.heading', { app: APP_NAME })}</h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                {t('about.purpose.p1')}
              </p>
              <p className="text-slate-600 leading-relaxed mb-4">
                {t('about.purpose.p2', { app: APP_NAME })}
              </p>
              <div className="grid grid-cols-2 gap-4 mt-6">
                {values.map((v) => (
                  <div key={v.key} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="text-navy mb-2">{v.icon}</div>
                    <h3 className="text-sm font-bold text-slate-900 mb-1">{t(`about.values.${v.key}.title`)}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{t(`about.values.${v.key}.desc`)}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              <div className="rounded-2xl overflow-hidden shadow-2xl shadow-navy/20">
                <img src={IMAGES.paddy} alt={t('img.paddyFields')} className="w-full h-[420px] object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy/70 via-transparent to-transparent"></div>
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <p className="font-semibold text-lg">{t('about.landMsg')}</p>
                  <p className="text-white/70 text-sm">{t('about.landSub')}</p>
                </div>
              </div>
              <div className="absolute -top-5 -left-5 bg-white rounded-2xl shadow-xl border border-slate-100 p-4 animate-float">
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-extrabold text-navy">36</span>
                  <span className="text-xs text-slate-500 leading-tight">{t('about.statesCovered')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── National Programmes ── */}
      <section className="py-16 bg-slate-50">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-saffron/10 text-saffron-dark text-xs font-semibold mb-3 uppercase tracking-wider">{t('about.programmes.badge')}</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mb-3">{t('about.programmes.heading')}</h2>
            <p className="text-slate-500 max-w-2xl mx-auto">{t('about.programmes.subtitle')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {nationalProgrammes.map((p, i) => (
              <div key={i} className="card-gov p-6 animate-fade-in-up" style={{ animationDelay: `${(i % 4) * 0.1}s` }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-2xl font-extrabold text-navy tracking-tight">{p.name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green/10 text-green uppercase">{t(`about.programmes.${p.key}.status`)}</span>
                </div>
                <p className="text-xs font-semibold text-slate-700 mb-2">{t(`about.programmes.${p.key}.full`)}</p>
                <p className="text-xs text-slate-500 leading-relaxed">{t(`about.programmes.${p.key}.desc`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 11 Stage Workflow ── */}
      <section className="py-16 bg-white">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <span className="inline-block px-3 py-1 rounded-full bg-green/10 text-green-dark text-xs font-semibold mb-3 uppercase tracking-wider">{t('about.pipeline.badge')}</span>
            <h2 className="text-3xl font-extrabold text-slate-900 mb-3">{t('about.pipeline.heading')}</h2>
            <p className="text-slate-500 max-w-2xl mx-auto">{t('about.pipeline.subtitle')}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {workflowStages.map((s) => (
              <div key={s.no} className="flex gap-4 p-4 rounded-xl border border-slate-100 hover:border-navy/20 hover:shadow-md transition-all">
                <div className="w-11 h-11 rounded-xl bg-navy/5 text-navy flex items-center justify-center shrink-0">
                  {s.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold bg-navy/5 text-navy px-1.5 py-0.5 rounded">{t('about.stage', { n: s.no })}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{t(`home.stage.${s.no}`)}</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">{t(`track.stage.${s.no}`)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-16 relative overflow-hidden">
        <img src={IMAGES.farmlandTargaon9} alt={t('img.farmland')} className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-navy/80"></div>
        <div className="px-4 sm:px-6 lg:px-8 text-center relative z-10 py-10">
          <img src={IMAGES.chakra} alt={t('img.ashokaChakra')} className="w-12 h-12 mx-auto mb-6 opacity-80" />
          <h2 className="text-3xl lg:text-4xl font-extrabold text-white mb-4">{t('about.cta.heading')}</h2>
          <p className="text-white/60 max-w-2xl mx-auto mb-8">{t('about.cta.subtitle')}</p>
          <Link to="/apply" className="btn-gov-saffron !text-base !py-3.5 !px-10">{t('home.hero.submitProposal')}</Link>
        </div>
      </section>
    </div>
  );
}
