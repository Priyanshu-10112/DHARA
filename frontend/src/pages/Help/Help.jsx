import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IMAGES } from '../../config/images';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const faqs = [
  {
    categoryKey: 'help.cat.gettingStarted',
    items: [
      { qKey: 'help.q.gs1', aKey: 'help.a.gs1' },
      { qKey: 'help.q.gs2', aKey: 'help.a.gs2' },
      { qKey: 'help.q.gs3', aKey: 'help.a.gs3' },
      { qKey: 'help.q.gs4', aKey: 'help.a.gs4' },
    ],
  },
  {
    categoryKey: 'help.cat.process',
    items: [
      { qKey: 'help.q.p1', aKey: 'help.a.p1' },
      { qKey: 'help.q.p2', aKey: 'help.a.p2' },
      { qKey: 'help.q.p3', aKey: 'help.a.p3' },
      { qKey: 'help.q.p4', aKey: 'help.a.p4' },
    ],
  },
  {
    categoryKey: 'help.cat.tracking',
    items: [
      { qKey: 'help.q.t1', aKey: 'help.a.t1' },
      { qKey: 'help.q.t2', aKey: 'help.a.t2' },
      { qKey: 'help.q.t3', aKey: 'help.a.t3' },
      { qKey: 'help.q.t4', aKey: 'help.a.t4' },
    ],
  },
  {
    categoryKey: 'help.cat.technical',
    items: [
      { qKey: 'help.q.c1', aKey: 'help.a.c1' },
      { qKey: 'help.q.c2', aKey: 'help.a.c2' },
      { qKey: 'help.q.c3', aKey: 'help.a.c3' },
    ],
  },
];

export default function Help() {
  const [open, setOpen] = useState(null);
  const [category, setCategory] = useState(faqs[0].categoryKey);
  const { t } = useLanguage();

  const active = faqs.find((f) => f.categoryKey === category);

  return (
    <div className="min-h-[80vh] bg-slate-50">
      {/* Header */}
      <section className="relative gradient-navy overflow-hidden py-16 noise-overlay">
        <img src={IMAGES.indiaGate} alt="" className="absolute inset-0 w-full h-full object-cover opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/75"></div>
        <div className="absolute right-[-100px] bottom-[-100px] w-[400px] h-[400px] rounded-full bg-saffron/5 pointer-events-none"></div>
        <div className="px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-4">
            <Link to="/" className="hover:text-white/70 transition">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-saffron/80">{t('help.helpCenter')}</span>
          </div>
          <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-3">{t('help.title')}</h1>
          <p className="text-white/60 max-w-xl">{t('help.subtitle')}</p>
        </div>
      </section>

      <div className="px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Category Sidebar */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sticky top-28">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-2">{t('help.browseTopics')}</h2>
              <div className="space-y-1">
                {faqs.map((f) => (
                  <button
                    key={f.categoryKey}
                    onClick={() => { setCategory(f.categoryKey); setOpen(null); }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      category === f.categoryKey
                        ? 'bg-navy text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t(f.categoryKey)}
                    <span className={`ml-2 text-xs ${category === f.categoryKey ? 'text-white/60' : 'text-slate-400'}`}>
                      {f.items.length}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-4 p-3 rounded-xl bg-saffron/5 border border-saffron/20">
                <p className="text-xs font-semibold text-saffron-dark mb-1">{t('help.stillStuck')}</p>
                <Link to="/contact" className="text-xs text-navy hover:underline font-medium">{t('help.contactSupport')}</Link>
              </div>

              {/* Reference documents */}
              <div className="mt-5">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-2">{t('help.keyDocuments')}</h2>
                <div className="space-y-2">
                  <a
                    href="/docs/larr-act-2013.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 hover:border-navy/40 hover:bg-slate-50 transition group"
                  >
                    <span className="text-lg">📕</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-semibold text-slate-800 group-hover:text-navy">{t('help.doc.larr')}</span>
                      <span className="block text-[10px] text-slate-400">{t('help.doc.larrSub')}</span>
                    </span>
                    <span className="text-xs text-navy font-bold">PDF ↗</span>
                  </a>
                  <a
                    href="/docs/sih26016-problem-statement.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 hover:border-navy/40 hover:bg-slate-50 transition group"
                  >
                    <span className="text-lg">📄</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-semibold text-slate-800 group-hover:text-navy">{t('help.doc.initiative')}</span>
                      <span className="block text-[10px] text-slate-400">{t('help.doc.initiativeSub')}</span>
                    </span>
                    <span className="text-xs text-navy font-bold">PDF ↗</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="lg:col-span-3">
            <div className="mb-6">
              <h2 className="text-2xl font-extrabold text-slate-900">{t(active.categoryKey)}</h2>
              <div className="h-1 w-16 bg-gradient-to-r from-saffron to-saffron-dark rounded-full mt-2"></div>
            </div>
            <div className="space-y-3">
              {active.items.map((item, idx) => {
                const isOpen = open === idx;
                return (
                  <div key={idx} className="card-gov overflow-hidden">
                    <button
                      onClick={() => setOpen(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between p-5 text-left hover:bg-slate-50/50 transition"
                    >
                      <span className="font-semibold text-slate-800 text-sm pr-4">{t(item.qKey)}</span>
                      <span className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                        isOpen ? 'bg-navy text-white rotate-45' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 -mt-1 animate-fade-in-up">
                        <div className="h-px bg-slate-100 mb-3"></div>
                        <p className="text-sm text-slate-600 leading-relaxed">{t(item.aKey)}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick action cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10">
              <Link to="/apply" className="card-gov overflow-hidden group">
                <div className="relative h-28 overflow-hidden">
                  <img src={IMAGES.parliament} alt={t('img.submitProposal')} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/70 to-transparent"></div>
                </div>
                <div className="p-5 text-center">
                  <h3 className="text-sm font-bold text-slate-900 mb-1 group-hover:text-navy">{t('help.quick.submit.title')}</h3>
                  <p className="text-xs text-slate-500">{t('help.quick.submit.desc')}</p>
                </div>
              </Link>
              <Link to="/track" className="card-gov overflow-hidden group">
                <div className="relative h-28 overflow-hidden">
                  <img src={IMAGES.farmlandTargaon} alt={t('img.trackAcquisition')} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/70 to-transparent"></div>
                </div>
                <div className="p-5 text-center">
                  <h3 className="text-sm font-bold text-slate-900 mb-1 group-hover:text-navy">{t('help.quick.track.title')}</h3>
                  <p className="text-xs text-slate-500">{t('help.quick.track.desc')}</p>
                </div>
              </Link>
              <Link to="/contact" className="card-gov overflow-hidden group">
                <div className="relative h-28 overflow-hidden">
                  <img src={IMAGES.railway} alt={t('img.contactSupport')} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/70 to-transparent"></div>
                </div>
                <div className="p-5 text-center">
                  <h3 className="text-sm font-bold text-slate-900 mb-1 group-hover:text-navy">{t('help.quick.contact.title')}</h3>
                  <p className="text-xs text-slate-500">{t('help.quick.contact.desc')}</p>
                </div>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
