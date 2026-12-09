import { useCases } from '../services/useCases';
import { canViewCase } from '../services/workflow';
import { currentUser } from '../services/workflow';
// Grievance / Objection module — file under s.15 (objections) or s.31 (grievance),
// plus officer response workflow. Used via /grievances/:appId.
import { useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { fileGrievance, respondGrievance } from '../services/applicationService';
import { useToast } from '../components/ui/Toast';
import { ROLE_DASHBOARD } from '../mock/users';
import PageHeader from '../components/ui/PageHeader';
import { useLanguage } from '../components/i18n/LanguageProvider';


// Public users see grievance status and type but NOT another person's personal details.
// Officer users see full detail + can respond.
// TODO (Backend): Filter by submitter identity server-side once auth is live.
const STATUS_STYLE = {
  filed:        'bg-blue-50 text-blue-700 border-blue-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  resolved:     'bg-green-100 text-green-700 border-green-300',
  escalated:    'bg-red-50 text-red-700 border-red-200',
};

export default function GrievancePage() {
  const { appId } = useParams();
  const { t } = useLanguage();
  const STATUS_LABEL = {
    filed: t('grievance.status.filed'), under_review: t('grievance.status.under_review'), resolved: t('grievance.status.resolved'), escalated: t('grievance.status.escalated'),
  };
  const app = useCases(false).find(a => a.id === appId);
  const [params,setParams] = useSearchParams();
  const receiptId = (params.get('receipt') || '').trim();
  const [receiptInput,setReceiptInput] = useState(receiptId);
  const allRows = app?.grievances || [];
  const user = currentUser();
  const isOfficer = ['lao','district'].includes(user.role) && canViewCase(user,app);
  const rows = isOfficer ? allRows : allRows.filter(g => g.id.toLowerCase() === receiptId.toLowerCase());
  const toast = useToast();

  // Grievance form state
  const [form, setForm] = useState({ type: 'Objection · s.15', name: '', subject: '', detail: '' });
  const [submitted, setSubmitted] = useState(false);
  const [busy,setBusy] = useState(false);
  // Respond state per row id
  const [responses, setResponses] = useState({});

  if (!app) return <div className="p-6 text-center text-slate-500">{t('grievance.notFound')}</div>;

  const home = ROLE_DASHBOARD[user.role] || '/';

  const submitForm = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.detail.trim()) return;
    setBusy(true);
    try {
      const receipt = await fileGrievance(appId, form);
      if (!receipt.id) throw Error(t('work.blocked'));
      setSubmitted(receipt.id);
      setReceiptInput(receipt.id);
      setParams({receipt:receipt.id},{replace:true});
      setForm({ type: form.type, name: '', subject: '', detail: '' });
      toast(`✓ ${form.type.split(' · ')[0]} ${t('grievance.filedToast')}`, 'success');
    } catch (err) { toast(err.message,'error'); } finally { setBusy(false); }
  };

  const doRespond = async (id, resolve = false) => {
    const text = (responses[id] || '').trim();
    if (!text) return;
    setBusy(true);
    try {
      const result = await respondGrievance(id, text, resolve, appId);
      if (!result.ok) throw Error(t('work.blocked'));
      setResponses((r) => ({ ...r, [id]: '' }));
      toast(`✓ ${t('grievance.responseToast')}`, 'success');
    } catch (err) { toast(err.message,'error'); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('grievance.title')}
        subtitle={`${app.projectName} · ${app.district}, ${app.state}`}
        breadcrumbs={[{ label: t('grievance.breadcrumb.project'), to: `/track/${appId}` }, { label: t('grievance.title') }]}
        right={<Link to={home} className="text-xs font-bold text-navy hover:underline">{t('grievance.backToDashboard')}</Link>}
      />

      <div className="p-6 max-w-5xl mx-auto">

      {submitted && (
        <div className="mb-6 rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-800">
          {t('grievance.filedBanner')} · <strong>{submitted}</strong>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left — grievance list */}
        <div className="lg:col-span-2 space-y-4">
          {!isOfficer && <form className="card-gov p-4 flex items-end gap-2" onSubmit={e => {
            e.preventDefault();
            setParams(receiptInput.trim() ? {receipt:receiptInput.trim()} : {},{replace:true});
          }}>
            <label className="flex-1 text-sm">{t('work.receipt')}<input type="search" required value={receiptInput} onChange={e=>setReceiptInput(e.target.value)} className="mt-1 block w-full rounded border p-2" /></label>
            <button className="btn-gov-primary">{t('nav.track')}</button>
          </form>}
          {(isOfficer || receiptId) && rows.length === 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 text-sm text-slate-500 text-center">
              {t(isOfficer ? 'grievance.noRows' : 'work.receiptMissing')}
            </div>
          )}

          {rows.map((g) => (
            <div key={g.id} className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${STATUS_STYLE[g.status]}`}>
                    {STATUS_LABEL[g.status]}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 ml-2">{t(`grievance.type.${g.typeKey}`)}</span>
                </div>
                <span className="text-[11px] text-slate-400">{new Date(g.filedAt).toLocaleString('en-IN', { dateStyle: 'medium' })}</span>
              </div>

              <h3 className="text-sm font-semibold text-slate-800">{g.subject}</h3><p className="text-xs text-slate-500">{g.id}</p>

              {isOfficer && (
                <p className="text-sm text-slate-600 mt-1">{g.detail}</p>
              )}

              {/* Official response — safe to show publicly (no personal data) */}
              {(g.response || g.status === 'resolved') && (
                <div className="mt-3 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
                  <span className="font-bold text-slate-800">{t('grievance.response')} </span>
                  {g.response || t('grievance.responseResolved')}
                  {/* NOTE: respondedBy (officer name) is internal — not shown publicly */}
                  {isOfficer && g.respondedBy && (
                    <p className="text-[10px] text-slate-400 mt-0.5">{t('grievance.respondedBy', { actor: g.respondedBy })} · {g.respondedAt && new Date(g.respondedAt).toLocaleDateString('en-IN')}</p>
                  )}
                </div>
              )}

              {/* Officer respond panel — authenticated officers only */}
              {isOfficer && g.status !== 'resolved' && (
                <div className="mt-3 flex gap-2">
                  <input
                    value={responses[g.id] || ''}
                    onChange={(e) => setResponses((r) => ({ ...r, [g.id]: e.target.value }))}
                    placeholder={t('grievance.responsePlaceholder')}
                    className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-navy"
                  />
                  <button
                    onClick={() => doRespond(g.id)}
                    disabled={busy || !(responses[g.id] || '').trim()}
                    className="text-xs font-semibold px-4 py-2 rounded-lg bg-navy text-white hover:bg-navy/90 disabled:opacity-40 transition"
                  >
                    {t('grievance.respond')}
                  </button><button className="text-xs text-green font-bold" disabled={busy || !(responses[g.id] || '').trim()} onClick={() => doRespond(g.id,true)}>{t('work.resolve')}</button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Right — file a grievance */}
        <div>
          <form onSubmit={submitForm} className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-saffron" /> {t('grievance.fileHeading')}
            </h2>
            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('grievance.typeLabel')}</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="w-full mb-3 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-navy"
            >
              <option>{t('grievance.typeObjection')}</option>
              <option>{t('grievance.typeGrievance')}</option>
            </select>

            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('grievance.name')}</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={user.name || t('grievance.namePlaceholder')}
              className="w-full mb-3 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-navy"
            />

            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('grievance.subject')}</label>
            <input
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              required
              placeholder={t('grievance.subjectPlaceholder')}
              className="w-full mb-3 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-navy"
            />

            <label className="block text-xs font-semibold text-slate-600 mb-1">{t('grievance.detail')}</label>
            <textarea
              value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
              required
              rows={4}
              placeholder={t('grievance.detailPlaceholder')}
              className="w-full mb-4 text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-navy resize-none"
            />

            <button type="submit" disabled={busy} className="w-full btn-gov-saffron !py-2.5 text-sm">
              {t('grievance.submitBtn')}
            </button>
          </form>

          <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-xs text-slate-600">
            {t('grievance.helpBox')}
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}