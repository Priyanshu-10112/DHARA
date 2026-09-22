import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getApplication, advanceApplication, satisfyGate } from '../../services/applicationService';
import { MOCK_STAGES } from '../../mock/stages';
import { GATE_DEFS } from '../../mock/complianceGates';
import ActivityLog from '../../components/ui/ActivityLog';
import ComplianceGates from '../../components/ui/ComplianceGates';
import { useToast } from '../../components/ui/Toast';
import PageHeader from '../../components/ui/PageHeader';
import { useLanguage } from '../../components/i18n/LanguageProvider';


// Demo document index — safe to extend; viewer renders any entry.
const DOC_META = [
  { titleKey: 'caseDetail.doc.dpr', file: 'DPR_NH46_2026.pdf', size: '12.4 MB', pages: 284, categoryKey: 'caseDetail.docCat.planning', uploadedBy: 'PIA · NHAI', date: '2026-06-18' },
  { titleKey: 'caseDetail.doc.sia', file: 'SIA_Report_NH46.pdf', size: '8.9 MB', pages: 142, categoryKey: 'caseDetail.docCat.socialImpact', uploadedBy: 'SIA Expert', date: '2026-07-02' },
  { titleKey: 'caseDetail.doc.survey', file: 'cadastral_BPL_1232.pdf', size: '4.2 MB', pages: 96, categoryKey: 'caseDetail.docCat.gis', uploadedBy: 'Survey Team', date: '2026-07-21' },
  { titleKey: 'caseDetail.doc.roR', file: 'RoR_Khasra1232.pdf', size: '1.1 MB', pages: 12, categoryKey: 'caseDetail.docCat.legal', uploadedBy: 'Collector Office', date: '2026-08-05' },
  { titleKey: 'caseDetail.doc.authorization', file: 'PIA_Auth_NHAI.pdf', size: '0.4 MB', pages: 3, categoryKey: 'caseDetail.docCat.administrative', uploadedBy: 'PIA · NHAI', date: '2026-08-30' },
];

export default function CaseDetail() {
  const { id } = useParams();
  const { t } = useLanguage();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionTaken, setActionTaken] = useState(false);
  const [advanceError, setAdvanceError] = useState(null);
  const [docView, setDocView] = useState(null);
  const toast = useToast();

  useEffect(() => {
    getApplication(id).then((data) => {
      setApp(data);
      setLoading(false);
    });
  }, [id]);

  const handleAdvance = async () => {
    setAdvanceError(null);
    setActionTaken(true);
    const res = await advanceApplication(id);
    if (!res.ok) {
      const gate = GATE_DEFS.find((g) => g.key === res.reason);
      const msg = gate ? `${gate.section} gate pending — clear it below to advance.` : 'Cannot advance this case.';
      setAdvanceError(msg);
      toast(`🔒 ${t('caseDetail.toast.gateBlocked')}: ${msg}`, 'warn');
      setActionTaken(false);
      return;
    }
    const updated = await getApplication(id);
    setApp(updated);
    setActionTaken(false);
    toast(t('caseDetail.toast.advanced'), 'success');
  };

  const handleSatisfy = async (gateKey) => {
    const res = await satisfyGate(id, gateKey);
    if (!res.ok) return;
    const gate = GATE_DEFS.find((g) => g.key === gateKey);
    const updated = await getApplication(id);
    setApp(updated);
    setAdvanceError(null);
    toast(`${gate?.section || gateKey} ${t('caseDetail.toast.gateSatisfied')}`, 'success');
  };

  if (loading) return <div className="flex justify-center py-12">{t('caseDetail.loading')}</div>;
  if (!app) return <div className="p-6 text-center text-slate-500">{t('caseDetail.notFound')}</div>;

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('caseDetail.header.title', { id: id.slice(0, 8).toUpperCase() })}
        subtitle={`${app.district}, ${app.state} · ${t(`projectType.${app.projectType.toLowerCase()}`)}`}
        breadcrumbs={[{ label: t('caseDetail.header.officerDashboard'), to: '/officer' }, { label: t('caseDetail.header.caseId', { id: id.slice(0, 8).toUpperCase() }) }]}
        right={<span className={`px-3 py-1 rounded-lg text-xs font-bold ${app.stageIndex >= 9 ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{t(`track.stage.${app.stageIndex + 1}`)}</span>}
      />

      <div className="p-6 max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Details */}
        <div className="lg:col-span-2 space-y-6">
          {/* Land Info */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">{t('caseDetail.landDetails')}</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Row label={t('caseDetail.land.khasra')} value={app.khasraNo} />
              <Row label={t('caseDetail.land.khata')} value={app.khataNo} />
              <Row label={t('caseDetail.land.village')} value={app.village} />
              <Row label={t('caseDetail.land.tehsil')} value={app.tehsil} />
            </div>
          </div>

          {/* Applicant */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">{t('caseDetail.applicant')}</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Row label={t('caseDetail.applicantName')} value={app.applicantName} />
              <Row label={t('caseDetail.phone')} value={app.phone} />
              <Row label={t('caseDetail.email')} value={app.email} />
              <Row label={t('caseDetail.aadhaar')} value={app.aadhaar ? `****${app.aadhaar.slice(-4)}` : '—'} />
            </div>
          </div>

          {/* Acquisition Details */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">{t('caseDetail.acquisitionDetails')}</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Row label={t('caseDetail.projectType')} value={t(`projectType.${app.projectType.toLowerCase()}`)} />
              <Row label={t('caseDetail.projectName')} value={app.projectName} />
              <Row label={t('caseDetail.landArea')} value={app.landAreaAcres ? `${app.landAreaAcres} acres` : '—'} />
              <Row label={t('caseDetail.purpose')} value={app.purpose || '—'} />
              <Row label={t('caseDetail.scheduledArea')} value={app.scheduledArea ? t('caseDetail.scheduledYes') : 'No'} />
            </div>
          </div>

          {/* Documents */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">{t('caseDetail.documents')}</h2>
            <div className="space-y-2">
              {DOC_META.map((doc, i) => (
                <button
                  key={i}
                  onClick={() => setDocView({ ...doc, i })}
                  className="w-full flex items-center gap-3 p-2 rounded-lg bg-slate-50 hover:bg-slate-100 transition text-left"
                >
                  <span className="text-lg">📄</span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-700">{t(doc.titleKey)}</p>
                    <p className="text-xs text-slate-400">{doc.file}</p>
                  </div>
                  <span className="text-xs text-brand-600 font-semibold">{t('caseDetail.view')} →</span>
                </button>
              ))}
            </div>
          </div>

          {/* Activity Log */}
          <div>
            <ActivityLog entries={app.activity} />
          </div>
        </div>

        {/* Right: Actions */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-4">{t('caseDetail.actions')}</h2>
            <div className="space-y-3">
              {advanceError && (
                <div className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-xs text-amber-800">
                  🔒 <strong>{t('caseDetail.gateBlocks')}</strong> {advanceError}
                </div>
              )}
              <button
                onClick={handleAdvance}
                disabled={actionTaken || app.stageIndex >= 10}
                className="w-full px-4 py-2.5 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-50 transition"
              >
                {actionTaken ? t('caseDetail.processing') : t('caseDetail.approveAdvance')}
              </button>
              <button className="w-full px-4 py-2.5 rounded-lg bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 transition">
                ⚠️ {t('caseDetail.raiseQuery')}
              </button>
              <button className="w-full px-4 py-2.5 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition">
                ✗ {t('caseDetail.reject')}
              </button>
              <Link
                to={`/track/${id}/compensation`}
                className="block w-full text-center px-4 py-2.5 rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy/90 transition"
              >
                💰 {t('caseDetail.compensation')}
              </Link>
            </div>
          </div>

          {/* Compliance Gates */}
          <ComplianceGates app={app} onSatisfy={handleSatisfy} />

          {/* Stage Progress */}
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">{t('caseDetail.stageProgress')}</h2>
            <div className="space-y-2">
              {MOCK_STAGES.map((s, i) => (
                <div key={i} className={`flex items-center gap-2 text-xs ${i <= app.stageIndex ? 'text-green-700' : 'text-slate-400'}`}>
                  <span>{i < app.stageIndex ? '✓' : i === app.stageIndex ? '→' : '○'}</span>
                  <span>{t(`track.stage.${i + 1}`)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Document viewer modal */}
      {docView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 backdrop-blur-sm p-4" onClick={() => setDocView(null)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
            {/* Simulated document preview */}
            <div className="bg-navy text-white px-5 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-white/60 mb-0.5">{t(docView.categoryKey)} · {docView.file}</p>
                <h3 className="font-bold">{t(docView.titleKey)}</h3>
              </div>
              <button onClick={() => setDocView(null)} className="text-white/70 hover:text-white text-xl leading-none" aria-label={t('a11y.close')}>✕</button>
            </div>
            <div className="p-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 bg-slate-100 border-b border-slate-200 text-xs text-slate-500">
                  <span>{docView.file}</span>
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green animate-pulse" /> {t('caseDetail.docVerified')}</span>
                </div>
                <div className="px-4 py-8 space-y-3">
                  <div className="space-y-2">
                    <div className="h-2.5 w-4/5 bg-slate-200 rounded" />
                    <div className="h-2.5 w-3/5 bg-slate-200 rounded" />
                    <div className="h-2.5 w-full bg-slate-200 rounded" />
                    <div className="h-2.5 w-11/12 bg-slate-200 rounded" />
                    <div className="h-2.5 w-2/3 bg-slate-200 rounded" />
                  </div>
                  <p className="text-[10px] text-slate-400 text-center pt-2">— {t('caseDetail.preview', { pages: docView.pages })} —</p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 mt-4 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                  <dt className="text-slate-400">{t('caseDetail.docSize')}</dt><dd className="font-semibold text-slate-800 mt-0.5">{docView.size}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                  <dt className="text-slate-400">{t('caseDetail.docPages')}</dt><dd className="font-semibold text-slate-800 mt-0.5">{docView.pages}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                  <dt className="text-slate-400">{t('caseDetail.uploadedBy')}</dt><dd className="font-semibold text-slate-800 mt-0.5">{docView.uploadedBy}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                  <dt className="text-slate-400">{t('caseDetail.uploadedOn')}</dt><dd className="font-semibold text-slate-800 mt-0.5">{new Date(docView.date).toLocaleDateString('en-IN')}</dd>
                </div>
              </dl>
              <div className="flex gap-2 mt-4">
                <button className="flex-1 px-4 py-2 rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy/90 transition" onClick={() => toast(t('caseDetail.toast.downloaded'), 'success')}>⬇ {t('caseDetail.download')}</button>
                <button className="flex-1 px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition" onClick={() => toast(t('caseDetail.toast.printed'), 'info')}>🖨 {t('caseDetail.print')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex gap-2">
      <span className="text-slate-500 w-28 shrink-0">{label}:</span>
      <span className="text-slate-900 font-medium">{value || '—'}</span>
    </div>
  );
}
