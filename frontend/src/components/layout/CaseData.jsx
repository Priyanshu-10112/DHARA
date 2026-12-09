import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getApplication, getMyApplications, getPublicApplications, subscribeCases } from '../../services/applicationService';
import { RemoteCasesContext } from '../../services/useCases';
import { useLanguage } from '../i18n/LanguageProvider';

function RemoteCases({ id, scoped, children }) {
  const { t } = useLanguage();
  const [records, setRecords] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    let version = 0;
    async function read() {
      const request = ++version;
      try {
        const cases = id ? [await getApplication(id)] : await (scoped ? getMyApplications() : getPublicApplications());
        if (active && request === version) { setRecords(cases); setFailed(false); }
      } catch (error) {
        if (!active || request !== version) return;
        if (id && error.response?.status === 404) { setRecords([]); setFailed(false); }
        else setFailed(true);
      }
    }
    read();
    const unsubscribe = subscribeCases(read);
    return () => { active = false; unsubscribe(); };
  }, [id, scoped, attempt]);
  if (failed) return <div role="alert" className="p-6">{t('work.loadFailed')} <button className="text-navy underline" onClick={() => retry(n => n+1)}>{t('work.retry')}</button></div>;
  if (!records) return <p role="status" className="p-6">{t('dashboard.loading')}</p>;
  return <RemoteCasesContext.Provider value={records}>{children}</RemoteCasesContext.Provider>;
}

export default function CaseData({ user, children }) {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  const section = parts[0] || '';
  const scoped = ['dashboard','admin','officer','early-warning','field'].includes(section);
  const needsCases = scoped || ['','track','grievances','reports','notifications','map'].includes(section);
  if (!needsCases || (scoped && !user.role)) return children;
  const id = section === 'officer' && parts[1] === 'cases' ? parts[2] : ['track','grievances'].includes(section) ? parts[1] : undefined;
  const key = JSON.stringify([scoped,user.role,user.org,user.state,user.district,user.id,id]);
  return <RemoteCases key={key} id={id} scoped={scoped}>{children}</RemoteCases>;
}
