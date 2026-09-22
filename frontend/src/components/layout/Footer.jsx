import { Link } from 'react-router-dom';
import { BRANDING, APP_NAME } from '../../config/env';
import { IMAGES } from '../../config/images';
import { useLanguage } from '../i18n/LanguageProvider';

const statePortals = [
  { label: 'MP Bhulekh', href: 'https://mpbhulekh.gov.in/' },
  { label: 'Bhoomi (KA)', href: 'https://bhoomi.karnataka.gov.in/' },
  { label: 'Dharani (AP/TG)', href: 'https://dharani.telangana.gov.in/' },
  { label: 'Digital Satbara (MH)', href: 'https://mahabhulekh.maharashtra.gov.in/' },
  { label: 'Apna Khata (RJ)', href: 'https://apnakhata.rajasthan.gov.in/' },
  { label: 'UP Bhulekh', href: 'https://upbhulekh.gov.in/' },
  { label: 'Patta Chitta (TN)', href: 'https://eservices.tn.gov.in/' },
  { label: 'DILRMP', href: 'https://dilrmp.gov.in/' },
];

export default function Footer() {
  const { t, lang } = useLanguage();

  const footerLinkGroups = [
    {
      titleKey: 'footer.quickLinks',
      links: [
        { labelKey: 'footer.submitProposal', to: '/apply' },
        { labelKey: 'footer.trackAcquisition', to: '/track' },
        { labelKey: 'footer.interactiveMap', to: '/map' },
        { labelKey: 'footer.fieldVerification', to: '/field' },
        { labelKey: 'footer.reportsAnalytics', to: '/reports' },
        { labelKey: 'footer.notificationsGazette', to: '/notifications' },
      ],
    },
    {
      titleKey: 'footer.egovernance',
      links: [
        { label: 'MP Bhulekh', href: 'https://mpbhulekh.gov.in/' },
        { label: 'Bhu-Naksha (Cadastral)', href: 'https://bhu-naksha.gov.in/' },
        { label: 'ULPIN / DILRMP', href: 'https://ulpindilrmp.gov.in/' },
        { label: 'NGDRS — Registration', href: 'https://ngdrs.gov.in/' },
      ],
    },
    {
      titleKey: 'footer.government',
      links: [
        { label: lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry, href: 'https://rural.nic.in/' },
        { label: lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department, href: 'https://dolr.gov.in/' },
        { labelKey: 'footer.larrAct', href: '/docs/larr-act-2013.pdf' },
      ],
    },
    {
      titleKey: 'footer.support',
      links: [
        { labelKey: 'footer.helpCenter', to: '/help' },
        { labelKey: 'footer.contactUs', to: '/contact' },
        { labelKey: 'footer.aboutPortal', to: '/about' },
        { labelKey: 'footer.earlyWarning', to: '/early-warning' },
      ],
    },
  ];

  return (
    <footer className="bg-navy-dark text-white mt-auto relative overflow-hidden">
      {/* Tricolor accent strip */}
      <div className="h-1 w-full bg-gradient-to-r from-saffron via-white to-green"></div>

      {/* Integration ticker — removed */}

      {/* Main footer */}
      <div className="px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-10">
          {/* Brand + contact */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <img src={IMAGES.dharaLogo} alt="DHARA" className="h-14 w-auto object-contain" />
              <div>
                <h3 className="font-gov-serif text-white font-bold text-lg leading-tight">{lang === 'hi' ? BRANDING.nameHindi : BRANDING.name}</h3>
                <p className="text-white/45 text-[10px] tracking-wider uppercase">{lang === 'hi' ? BRANDING.govtHindi : BRANDING.govt}</p>
              </div>
            </div>
            <p className="text-white/55 text-xs leading-relaxed mb-4">
              <span className="text-white/80 font-semibold">{lang === 'hi' ? BRANDING.taglineHindi : BRANDING.tagline}.</span><br />
              {t('footer.tagline')}
            </p>
            <address className="not-italic text-white/50 text-xs leading-relaxed space-y-1 mb-4">
              <p className="font-semibold text-white/70">{lang === 'hi' ? BRANDING.departmentHindi : BRANDING.department}, {lang === 'hi' ? BRANDING.ministryHindi : BRANDING.ministry}</p>
              <p>Nirman Bhawan, New Delhi — 110011</p>
              <p>{t('footer.helpdesk')}: <span className="text-saffron font-semibold">{BRANDING.helpdesk}</span> ·{' '}
                <a href={`mailto:${BRANDING.email}`} className="hover:text-saffron transition">{BRANDING.email}</a>
              </p>
            </address>
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-1 rounded bg-white/10 text-white/60 text-[10px] font-medium">Digital India</span>
            </div>
          </div>

          {/* Link columns */}
          {footerLinkGroups.map((group) => (
            <div key={group.titleKey}>
              <h4 className="text-white font-semibold text-[13px] mb-4 flex items-center gap-2">
                <span className="w-4 h-0.5 rounded-full bg-saffron"></span>
                {t(group.titleKey)}
              </h4>
              <ul className="space-y-2.5">
                {group.links.map((link) => (
                  <li key={link.labelKey || link.label}>
                    {link.href ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-white/50 text-xs hover:text-saffron hover:pl-1 transition-all duration-200"
                      >
                        {link.labelKey ? t(link.labelKey) : link.label}
                      </a>
                    ) : (
                      <Link to={link.to} className="text-white/50 text-xs hover:text-saffron hover:pl-1 transition-all duration-200">
                        {link.labelKey ? t(link.labelKey) : link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Disclaimer bar */}
      <div className="border-t border-white/10 bg-navy/40">
        <div className="px-4 sm:px-6 lg:px-8 py-4 text-[11px] text-white/40 leading-relaxed">
          <p>{t('footer.disclaimer', { tag: 'SIH26016' })}</p>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-white/10">
        <div className="px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/40">
            <div className="flex items-center gap-4">
              <span className="font-gov-serif text-white/60">॥ सत्यमेव जयते ॥</span>
              <span className="hidden sm:inline">·</span>
              <span>© 2026 {lang === 'hi' ? BRANDING.nameHindi : BRANDING.name}</span>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/help" className="hover:text-white/70 transition">{t('footer.terms')}</Link>
              <Link to="/help" className="hover:text-white/70 transition">{t('footer.privacy')}</Link>
              <Link to="/help" className="hover:text-white/70 transition">{t('footer.copyright')}</Link>
              <Link to="/about" className="hover:text-white/70 transition">{t('footer.sitemap')}</Link>
            </div>
          </div>
          <div className="text-center mt-3 text-[10px] text-white/25">
            {t('footer.contentOwned', { dept: BRANDING.department })} · Designed &amp; developed for SIH 2026
          </div>
        </div>
      </div>
    </footer>
  );
}
