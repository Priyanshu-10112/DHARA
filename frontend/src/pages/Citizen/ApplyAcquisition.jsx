import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { STATES, DISTRICTS } from '../../mock/states';
import { USE_APPLICATION_API } from '../../config/env';
import {
  createApplication, getApplicationJurisdictions, getPersistentApplication,
  saveApplicationDraft, submitApplicationDraft,
} from '../../services/applicationService';
import { generatePresetFromKMZ } from '../../mock/alignment';
import Stepper from '../../components/stage/Stepper';
import PageHeader from '../../components/ui/PageHeader';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const STEPS = [
  { labelKey: 'apply.steps.project', key: 'project' },
  { labelKey: 'apply.steps.land', key: 'land' },
  { labelKey: 'apply.steps.pia', key: 'pia' },
  { labelKey: 'apply.steps.docs', key: 'docs' },
  { labelKey: 'apply.steps.review', key: 'review' },
];

const PROJECT_TYPES = [
  ['highway', 'apply.step0.type.highway'],
  ['railway', 'apply.step0.type.railway'],
  ['irrigation', 'apply.step0.type.irrigation'],
  ['industrial', 'apply.step0.type.industrial'],
  ['renewable', 'apply.step0.type.renewable'],
  ['urban', 'apply.step0.type.urban'],
];

const DOC_FIELDS = [
  ['dpr', 'apply.step3.doc.dpr'],
  ['siaReport', 'apply.step3.doc.siaReport'],
  ['landSurvey', 'apply.step3.doc.landSurvey'],
  ['titleDeed', 'apply.step3.doc.titleDeed'],
  ['ownershipProof', 'apply.step3.doc.ownershipProof'],
  ['idProof', 'apply.step3.doc.idProof'],
  ['envClearance', 'apply.step3.doc.envClearance'],
];

export default function ApplyAcquisition() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const draftId = USE_APPLICATION_API ? searchParams.get('draft') : null;
  const [jurisdictions, setJurisdictions] = useState([]);
  const [loading, setLoading] = useState(USE_APPLICATION_API);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const { t } = useLanguage();
  const user = currentUser();
  const [submitError,setSubmitError] = useState('');
  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    // Project Details
    projectName: '',
    lrbOrg: user.role === 'lrb' ? user.org : defaultLRB,
    piaOrg: user.role === 'pia' ? user.org : defaultPIA, depositRequired: '',
    projectType: 'highway',
    purpose: '',
    estimatedCost: '',
    description: '',
    applicantOrganization: '',
    estimatedParcels: '',
    estimatedFamilies: '',
    // Land Identification
    state: '',
    district: '',
    tehsil: '',
    village: '',
    khasraNo: '',
    areaAcres: '',
    areaUnit: 'ACRES',
    scheduledArea: false,
    jurisdictionId: '',
    version: null,
    // PIA & SIA
    piaContact: '',
    piaEmail: '',
    siaConducted: 'no',
    publicHearingDate: '',
    // Documents
    scheduledArea: false, urgency: false, docs: {},
  });

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  useEffect(() => {
    if (!USE_APPLICATION_API) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    Promise.all([
      getApplicationJurisdictions(controller.signal),
      draftId ? getPersistentApplication(draftId, controller.signal) : null,
    ]).then(([locations, draft]) => {
      setJurisdictions(locations);
      if (draft && draft.status !== 'DRAFT') {
        setLoadError('applications.draftOnly');
        return;
      }
      if (draft) {
        const details = draft.details || {};
        setForm({
          ...Object.fromEntries(Object.entries(details).map(([key, value]) => [key, value ?? ''])),
          projectType: details.projectType?.toLowerCase() || '',
          areaAcres: details.proposedLandArea ?? '',
          estimatedCost: details.estimatedProjectCost ?? '',
          areaUnit: details.areaUnit || 'ACRES',
          jurisdictionId: draft.jurisdictionPath.at(-1)?.id || '',
          siaConducted: details.siaConducted ? 'yes' : 'no',
          version: draft.version,
        });
      }
    }).catch(() => {
      if (!controller.signal.aborted) setLoadError('applications.loadError');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [draftId]);

  const locations = new Map(jurisdictions.map((location) => [location.id, location]));
  const locationLabel = (location) => {
    const parent = locations.get(location.parentId);
    return parent ? `${location.name} · ${parent.name}` : location.name;
  };
  const selectedLocation = locations.get(Number(form.jurisdictionId));

  // KMZ/KML alignment upload state: idle → validating → uploaded.
  const [align, setAlign] = useState({ status: 'idle', name: '', size: 0, error: '' });

  const handleAlignment = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAlign({status:'validating',name:file.name,size:file.size,error:''});
    try {
      const geometry = await readAlignment(file);
      setForm(f => ({...f, alignmentFile:{name:file.name,size:file.size,geometry}}));
      setAlign({status:'uploaded',name:file.name,size:file.size,error:''});
    } catch (error) {
      setForm(f => ({...f, alignmentFile:null}));
      setAlign({status:'idle',name:'',size:0,error:error.message});
    }
  };

  const removeAlignment = () => {
    setAlign({ status: 'idle', name: '', size: 0, error: '' });
    setForm((f) => ({ ...f, alignmentFile: null }));
  };

  const valid = () => {
    if (step === 0) return form.projectName && form.projectType;
    if (step === 1) return (USE_APPLICATION_API ? selectedLocation : form.state && form.district) && form.khasraNo;
    if (step === 2) return form.piaName && form.piaContact;
    return true;
  };

  const handleSave = async (submit) => {
    setSubmitting(true);
    setSaveError('');
    try {
      let app;
      if (!USE_APPLICATION_API || (submit && !draftId)) {
        app = await createApplication(form);
      } else {
        app = await saveApplicationDraft(form, draftId);
        if (submit) {
          setForm((current) => ({ ...current, version: app.version }));
          app = await submitApplicationDraft(app.id);
        }
      }
      if (app.alignment) {
        navigate(`/map?state=${app.state}&city=${app.districtCode}&align=${app.id}`);
      } else {
        navigate(`/track/${app.caseNumber || app.id}`);
      }
    } catch (error) {
      const problem = error.response?.data;
      setSaveError([problem?.message || t('applications.editError'),
        ...(problem?.fieldErrors || []).map(({ field, message }) => `${field}: ${message}`)].join(' '));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p role="status" className="p-6 text-center">{t('common.loading')}</p>;
  if (loadError) return <p role="alert" className="p-6 text-center text-red-700">{t(loadError)}</p>;

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('apply.title')}
        subtitle={t('apply.subtitle')}
        breadcrumbs={[{ label: t('nav.home'), to: '/' }, { label: t('apply.title') }]}
      />

      <div className="p-6 max-w-4xl mx-auto">
      <p role="alert" className="text-red-700">{submitError}</p><Stepper steps={STEPS.map((s) => t(s.labelKey))} current={step} />

      <div className="bg-white rounded-xl border border-slate-200 p-6 mt-6">
        {/* Step 0: Project Details */}
        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">{t('apply.step0.heading')}</h2>
            <Field label={t('apply.step0.projectName')} value={form.projectName} onChange={set('projectName')} placeholder={t('apply.step0.projectNamePh')} />
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('apply.step0.projectType')}</label>
              <div className="flex flex-wrap gap-3">
                {PROJECT_TYPES.map(([val, labelKey]) => (
                  <label key={val} className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm cursor-pointer transition ${form.projectType === val ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                    <input type="radio" name="projectType" value={val} checked={form.projectType === val} onChange={set('projectType')} className="sr-only" />
                    {t(labelKey)}
                  </label>
                ))}
              </div>
            </div>
            <Field label={t('work.lrb')} value={form.lrbOrg} disabled={user.role === 'lrb'} onChange={set('lrbOrg')} />
            <Field label={t('work.deposit')} type="number" value={form.depositRequired} onChange={set('depositRequired')} />
            <Field label={t('apply.step0.purpose')} value={form.purpose} onChange={set('purpose')} placeholder={t('apply.step0.purposePh')} />
            <Field label={t('apply.step0.cost')} value={form.estimatedCost} onChange={set('estimatedCost')} placeholder={t('apply.step0.costPh')} />
            {USE_APPLICATION_API && <>
              <Field label={t('applications.organization')} value={form.applicantOrganization} onChange={set('applicantOrganization')} />
              <label className="block text-sm font-medium text-slate-700">
                {t('applications.description')}
                <textarea className="input-gov w-full mt-1" rows={3} value={form.description || ''} onChange={set('description')} />
              </label>
            </>}

            {/* KMZ/KML alignment upload (optional) */}
            {align.status === 'uploaded' && (
              <p className="text-xs text-green-600 font-medium px-1">
                ✓ {t('apply.alignment.autoFilled')}
              </p>
            )}
            {!USE_APPLICATION_API && <div className="border border-slate-200 rounded-xl p-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                {t('apply.step0.alignment')}
                <span className="text-slate-400 font-normal"> · {t('apply.alignment.hint')}</span>
              </label>
              {align.status === 'uploaded' ? (
                <div className="flex items-center justify-between gap-3 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-green-600 text-lg shrink-0">🗺️</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-green-800 truncate">{align.name}</p>
                      <p className="text-xs text-green-600">
                        {t('apply.alignment.uploaded')} · {(align.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={removeAlignment}
                    className="text-xs font-medium text-green-700 hover:text-green-900 shrink-0"
                  >
                    {t('apply.alignment.remove')}
                  </button>
                </div>
              ) : (
                <>
                  <label
                    className={`flex flex-col items-center justify-center gap-1 border-2 border-dashed rounded-lg px-4 py-6 cursor-pointer transition ${
                      align.error
                        ? 'border-red-300 bg-red-50'
                        : 'border-slate-300 hover:border-brand-400 bg-slate-50'
                    }`}
                  >
                    <input
                      type="file"
                      disabled={align.status === 'validating'} accept=".kmz,.kml"
                      className="sr-only"
                      onChange={handleAlignment}
                      key={align.status + align.name}
                    />
                    {align.status === 'validating' ? (
                      <>
                        <span className="animate-spin inline-block h-5 w-5 border-2 border-brand-500 border-t-transparent rounded-full" />
                        <span className="text-sm text-slate-600">{t('apply.alignment.validating')}</span>
                      </>
                    ) : (
                      <>
                        <span className="text-2xl">📁</span>
                        <span className="text-sm text-slate-600">
                          {t('apply.alignment.drop') || 'Upload .KMZ / .KML'}
                        </span>
                      </>
                    )}
                  </label>
                  {align.error && (
                    <p className="text-xs text-red-600 mt-1">{align.error}</p>
                  )}
                </>
              )}
            </div>}
          </div>
        )}

        {/* Step 1: Land Identification */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">{t('apply.step1.heading')}</h2>
            <p className="text-sm text-slate-500 mb-2">{t('apply.step1.hint')}</p>
            {USE_APPLICATION_API ? <>
              <Field label={t('applications.chooseJurisdiction')} value={form.jurisdictionId} onChange={set('jurisdictionId')}>
                <option value="">{t('applications.chooseJurisdiction')}</option>
                {jurisdictions.filter(({ type }) => ['DISTRICT', 'TEHSIL', 'VILLAGE'].includes(type)).map((location) => (
                  <option key={location.id} value={location.id}>{locationLabel(location)}</option>
                ))}
              </Field>
              <Field label={t('apply.step1.village')} value={form.village} onChange={set('village')} />
            </> : <>
            <Field label={t('apply.step1.state')} value={form.state} onChange={set('state')}>
              <option value="">{t('apply.step1.selectState')}</option>
              {STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </Field>
            <Field label={t('apply.step1.district')} value={form.district} onChange={set('district')}>
              <option value="">{t('apply.step1.selectDistrict')}</option>
              {DISTRICTS.filter((d) => !form.state || d.state === form.state).map((d) => (
                <option key={d.code} value={d.code}>{d.name}</option>
              ))}
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('apply.step1.tehsil')} value={form.tehsil} onChange={set('tehsil')} placeholder={t('apply.step1.tehsilPh')} />
              <Field label={t('apply.step1.village')} value={form.village} onChange={set('village')} placeholder={t('apply.step1.villagePh')} />
            </div>
            </>}
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('apply.step1.khasra')} value={form.khasraNo} onChange={set('khasraNo')} placeholder={t('apply.step1.khasraPh')} />
              <Field label={t(USE_APPLICATION_API ? 'caseDetail.landArea' : 'apply.step1.area')} value={form.areaAcres} onChange={set('areaAcres')} placeholder={t('apply.step1.areaPh')} />
            </div>
            {USE_APPLICATION_API && <div className="grid grid-cols-2 gap-4">
              <Field label={t('applications.areaUnit')} value={form.areaUnit} onChange={set('areaUnit')}>
                <option value="ACRES">{t('common.unit.acres')}</option>
                <option value="HECTARES">{t('applications.hectares')}</option>
              </Field>
              <Field label={t('applications.parcels')} value={form.estimatedParcels} onChange={set('estimatedParcels')} />
              <Field label={t('applications.families')} value={form.estimatedFamilies} onChange={set('estimatedFamilies')} />
            </div>}
            {USE_APPLICATION_API && <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={Boolean(form.scheduledArea)}
                onChange={(event) => setForm((current) => ({ ...current, scheduledArea: event.target.checked }))} />
              {t('workflow.demoScheduledArea')}
            </label>}
          </div>
        )}

        {/* Step 2: PIA & SIA Info */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">{t('apply.step2.heading')}</h2>
            <Field label={t('apply.step2.pia')} value={form.piaOrg} disabled={user.role === 'pia'} onChange={set('piaOrg')} placeholder={t('apply.step2.piaPh')} />
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('apply.step2.contact')} value={form.piaContact} onChange={set('piaContact')} placeholder={t('apply.step2.contactPh')} />
              <Field label={t('apply.step2.email')} value={form.piaEmail} onChange={set('piaEmail')} placeholder={t('apply.step2.emailPh')} type="email" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">{t('apply.step2.sia')}</label>
              <div className="flex gap-3">
                {[['yes', t('apply.step2.siaYes')], ['no', t('apply.step2.siaNo')]].map(([val, label]) => (
                  <label key={val} className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm cursor-pointer transition ${form.siaConducted === val ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
                    <input type="radio" name="siaConducted" value={val} checked={form.siaConducted === val} onChange={set('siaConducted')} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <Field label={t('apply.step2.hearingDate')} value={form.publicHearingDate} onChange={set('publicHearingDate')} type="date" />
          </div>
        )}

        {/* Step 3: Documents */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">{t('apply.step3.heading')}</h2>
            {USE_APPLICATION_API ? <p className="text-sm text-slate-500">{t('documents.attachAfterSave')}</p> : <>
            <p className="text-sm text-slate-500">{t('apply.step3.hint')}</p>
            {DOC_FIELDS.map(([key, labelKey]) => (
              <div key={key} className="border border-dashed border-slate-300 rounded-lg p-4 hover:border-brand-400 transition">
                <label className="block text-sm font-medium text-slate-700 mb-2">{t(labelKey)}</label>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setForm((f) => ({ ...f, docs: { ...f.docs, [key]: files } }));
                  }}
                  className="block w-full text-sm text-slate-500 file:mr-4 file:py-1 file:px-3 file:rounded file:border-0 file:text-sm file:font-medium file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
                />
              </div>
            ))}
            </>}

          </div>
        )}

        {/* Step 4: Review */}
        {step === 4 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">{t('apply.step4.heading')}</h2>
            <ReviewSection title={t('apply.step4.section.project')}>
              <Row label={t('work.lrb')} value={form.lrbOrg} />
              <Row label={t('work.deposit')} value={form.depositRequired || '0'} />
              <Row label={t('apply.step4.row.projectName')} value={form.projectName} />
              <Row label={t('apply.step4.row.projectType')} value={form.projectType?.replace(/_/g, ' ')} />
              <Row label={t('apply.step4.row.purpose')} value={form.purpose} />
              <Row label={t('apply.step4.row.cost')} value={form.estimatedCost ? `₹${Number(form.estimatedCost).toLocaleString('en-IN')}` : '—'} />
              <Row label={t('apply.step4.row.alignment')} value={form.alignmentFile ? form.alignmentFile.name : '—'} />
            </ReviewSection>
            <ReviewSection title={t('apply.step4.section.land')}>
                            {USE_APPLICATION_API ? <Row label={t('applications.chooseJurisdiction')} value={selectedLocation && locationLabel(selectedLocation)} /> : <>
                <Row label={t('apply.step4.row.state')} value={form.state} />
                <Row label={t('apply.step4.row.district')} value={form.district} />
                <Row label={t('apply.step4.row.tehsil')} value={form.tehsil} />
              </>}
              <Row label={t('apply.step4.row.village')} value={form.village} />
              <Row label={t('apply.step4.row.khasra')} value={form.khasraNo} />
              <Row label={t('apply.step4.row.area')} value={form.areaAcres ? `${form.areaAcres} ${t(form.areaUnit === 'HECTARES' ? 'applications.hectares' : 'common.unit.acres')}` : '—'} />
            </ReviewSection>
            <ReviewSection title={t('apply.step4.section.pia')}>
              <Row label={t('apply.step4.row.pia')} value={form.piaOrg} />
              <Row label={t('apply.step4.row.contact')} value={form.piaContact} />
              <Row label={t('apply.step4.row.email')} value={form.piaEmail} />
              <Row label={t('apply.step4.row.sia')} value={form.siaConducted === 'yes' ? t('apply.step4.row.siaYes') : t('apply.step4.row.siaNo')} />
              <Row label={t('apply.step4.row.hearing')} value={form.publicHearingDate || '—'} />
            </ReviewSection>
          </div>
        )}

        {saveError && <p role="alert" className="mt-4 text-sm text-red-700">{saveError}</p>}
        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-200">
          <button
            onClick={() => setStep((s) => s - 1)}
            disabled={step === 0}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            ← {t('common.back')}
          </button>

          {USE_APPLICATION_API && <button type="button" disabled={submitting} onClick={() => handleSave(false)}
            className="px-4 py-2 rounded-lg text-sm font-semibold border border-slate-200 text-navy disabled:opacity-50">
            {t('applications.saveDraft')}
          </button>}
          {step < STEPS.length - 1 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={!valid()}
              className="px-5 py-2 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              {t('common.continue')} →
            </button>
          ) : (
            <button
              onClick={() => handleSave(true)}
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-50 transition"
            >
              {submitting ? t('apply.submitting') : t('apply.submit')}
            </button>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', placeholder = '', children, disabled = false }) {
  const id = useId();
  if (children) {
    return (
      <div>
        <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
        <select id={id} value={value} onChange={onChange} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none">
          {children}
        </select>
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <input
        id={id} disabled={disabled} type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
      />
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex gap-3 text-sm py-1.5">
      <span className="text-slate-500 w-36 shrink-0">{label}</span>
      <span className="text-slate-900 font-medium">{value || '—'}</span>
    </div>
  );
}

function ReviewSection({ title, children }) {
  return (
    <div className="bg-slate-50 rounded-lg p-4">
      <h3 className="text-sm font-semibold text-slate-700 mb-2 uppercase tracking-wide">{title}</h3>
      {children}
    </div>
  );
}