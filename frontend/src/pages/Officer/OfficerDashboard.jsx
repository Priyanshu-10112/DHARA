import { useState } from 'react';
import CaseQueue from '../../components/stage/CaseQueue';
import { useLanguage } from '../../components/i18n/LanguageProvider';
export default function OfficerDashboard() {
  const [search, setSearch] = useState('');
  const { t } = useLanguage();
  return <main className="mx-auto w-full max-w-5xl p-6 space-y-4">
    <label>{t('officerDashboard.searchPh')}<input className="block border rounded p-2" type="search" value={search} onChange={e => setSearch(e.target.value)} /></label>
    <CaseQueue all search={search} />
  </main>;
}
