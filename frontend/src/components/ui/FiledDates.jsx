import { useLanguage } from '../i18n/LanguageProvider';

export default function FiledDates({from,to,change}) {
  const {t} = useLanguage();
  return <div className="flex flex-wrap gap-3 text-sm">
    <label>{t('work.from')}<input className="block rounded border px-2 py-1" type="date" value={from} max={to || undefined} onChange={e=>change(e.target.value,to)} /></label>
    <label>{t('work.to')}<input className="block rounded border px-2 py-1" type="date" value={to} min={from || undefined} onChange={e=>change(from,e.target.value)} /></label>
  </div>;
}
