import { Link } from 'react-router-dom';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function Register() {
  const { lang } = useLanguage();
  const hi = lang === 'hi';
  return <main className="mx-auto max-w-2xl px-6 py-14 space-y-5">
    <h1 className="text-3xl font-bold text-navy">{hi ? 'नागरिक सेवाएँ' : 'Citizen services'}</h1>
    <p>{hi ? 'परियोजना का नाम, खसरा या केस आईडी खोजें। केस खोलकर सूचना, आपत्ति और उसका उत्तर देखें।' : 'Search by project, khasra or case ID. Open the case to see notices, file an objection or check its response.'}</p>
    <Link className="btn-gov-saffron" to="/track">{hi ? 'परियोजना या आपत्ति देखें' : 'Track a project or objection'}</Link>
    <p><Link className="text-navy underline" to="/login">{hi ? 'विभागीय लॉगिन' : 'Stakeholder login'}</Link></p>
  </main>;
}
