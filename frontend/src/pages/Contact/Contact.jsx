import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../components/i18n/LanguageProvider';
import { IMAGES } from '../../config/images';

export default function Contact() {
  const { t } = useLanguage();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  const contactCards = [
    { icon: '📞', titleKey: 'contact.card.helpdesk.title', details: [{ text: t('contact.card.helpdesk.tollfree') }, { text: t('contact.card.helpdesk.hours') }] },
    { icon: '📧', titleKey: 'contact.card.email.title', details: [{ text: 'support-dhara@gov.in' }, { text: 'grievance-dhara@gov.in' }] },
    { icon: '🏛️', titleKey: 'contact.card.office.title', details: [{ text: 'Nirman Bhawan, New Delhi — 110011' }, { text: t('contact.card.office.dept') }] },
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    alert(t('contact.form.success'));
    setForm({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div>
      {/* ── Page Header ── */}
      <section className="relative gradient-navy overflow-hidden py-16 noise-overlay">
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/70"></div>
        <div className="px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="flex items-center gap-2 text-white/40 text-xs mb-4">
            <Link to="/" className="hover:text-white/70 transition">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-saffron/80">{t('contact.breadcrumb')}</span>
          </div>
          <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-3">{t('contact.title')}</h1>
          <p className="text-white/60 max-w-2xl leading-relaxed">
            {t('contact.heroDesc')}
          </p>
        </div>
      </section>

      {/* ── Contact Cards ── */}
      <section className="py-16 bg-white">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {contactCards.map((card, i) => (
              <div key={i} className="card-gov p-6 text-center animate-fade-in-up" style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="text-3xl mb-3">{card.icon}</div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">{t(card.titleKey)}</h3>
                {card.details.map((d, j) => (
                  <p key={j} className="text-xs text-slate-500 leading-relaxed">{d.text}</p>
                ))}
              </div>
            ))}
          </div>

          {/* ── Contact Form + Map ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="card-gov p-6">
              <h2 className="text-lg font-extrabold text-slate-900 mb-4">{t('contact.form.heading')}</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('contact.form.name')}</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-gov w-full"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('contact.form.email')}</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-gov w-full"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('contact.form.subject')}</label>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="input-gov w-full"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t('contact.form.message')}</label>
                  <textarea
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="input-gov w-full"
                    rows={4}
                    required
                  />
                </div>
                <button type="submit" className="btn-gov-saffron w-full !py-2.5">{t('contact.form.submit')}</button>
              </form>
            </div>
            <div className="space-y-6">
              <div className="rounded-2xl overflow-hidden h-[300px] relative">
                <img
                  src={IMAGES.nirmanBhawan}
                  alt="Nirman Bhawan, New Delhi — Ministry of Rural Development"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    e.currentTarget.parentElement.classList.add('bg-slate-100', 'border', 'border-slate-200', 'flex', 'items-center', 'justify-center');
                  }}
                />
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-navy/80 to-transparent px-4 py-3">
                  <p className="text-white text-xs font-semibold">Nirman Bhawan, New Delhi — 110011</p>
                  <p className="text-white/70 text-[10px]">Ministry of Rural Development, Government of India</p>
                </div>
              </div>
              <div className="card-gov p-5 bg-green/5 border-green/20">
                <h3 className="text-sm font-bold text-green-dark mb-2">{t('contact.grievance.heading')}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {t('contact.grievance.desc')}
                </p>
              </div>
              <div className="card-gov p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">{t('contact.quickLinks.heading')}</h3>
                <div className="space-y-2">
                  <Link to="/help" className="block text-xs text-navy hover:text-saffron font-semibold transition">{t('contact.quickLinks.helpCenter')} →</Link>
                  <Link to="/track" className="block text-xs text-navy hover:text-saffron font-semibold transition">{t('contact.quickLinks.trackStatus')} →</Link>
                  <Link to="/notifications" className="block text-xs text-navy hover:text-saffron font-semibold transition">{t('contact.quickLinks.latestNotifications')} →</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
