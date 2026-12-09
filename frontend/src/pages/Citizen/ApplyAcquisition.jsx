import { useState, useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { STATES, DISTRICTS } from '../../mock/states';
import { createApplication } from '../../services/applicationService';
import { readAlignment } from '../../services/readAlignment';
import { currentUser, defaultPIA, defaultLRB } from '../../services/workflow';
import { saveFiles } from '../../services/attachments';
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
    // Land Identification
    state: '',
    district: '',
    tehsil: '',
    village: '',
    khasraNo: '',
    areaAcres: '',
    // PIA & SIA
    piaContact: '',
    piaEmail: '',
    siaConducted: 'no',
    publicHearingDate: '',
    // Documents
    scheduledArea: false, urgency: false, docs: {},
  });

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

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
    if (step === 0) return form.projectName.trim() && form.projectType && form.lrbOrg.trim() && Number(form.depositRequired) >= 0 && align.status !== 'validating';
    if (step === 1) return form.state && form.district && form.khasraNo.trim() && Number(form.areaAcres) > 0;
    if (step === 2) return form.piaOrg.trim() && form.piaContact.trim();
    return true;
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const docs = {};
      for (const [group, files] of Object.entries(form.docs)) docs[group] = await saveFiles(files);
      const newApp = await createApplication({...form, piaName:form.piaOrg, docs});
      // With an alignment, auto-open the project's GIS view so the LRB
      // immediately sees the corridor drawn over the map.
      if (newApp.alignment) {
        navigate(`/map?state=${newApp.state}&city=${newApp.districtCode}&align=${newApp.id}`);
      } else {
        navigate(`/track/${newApp.id}`);
      }
    } catch (error) { setSubmitError(error.message); } finally { setSubmitting(false); }
  };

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

            {/* KMZ/KML alignment upload (optional) */}
            <div className="border border-slate-200 rounded-xl p-4">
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
            </div>
          </div>
        )}

        {/* Step 1: Land Identification */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 mb-4">{t('apply.step1.heading')}</h2>
            <p className="text-sm text-slate-500 mb-2">{t('apply.step1.hint')}</p>
            <div className="flex flex-wrap gap-4">
              {[['scheduledArea','caseDetail.scheduledArea'],['urgency','gates.urgencyPath']].map(([key,label]) =>
                <label key={key} className="flex items-center gap-2"><input type="checkbox" checked={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.checked}))} />{t(label)}</label>)}
            </div>
            <Field label={t('apply.step1.state')} value={form.state} onChange={e => setForm(f => ({...f,state:e.target.value,district:''}))}>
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
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('apply.step1.khasra')} value={form.khasraNo} onChange={set('khasraNo')} placeholder={t('apply.step1.khasraPh')} />
              <Field label={t('apply.step1.area')} value={form.areaAcres} onChange={set('areaAcres')} placeholder={t('apply.step1.areaPh')} />
            </div>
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
              {form.scheduledArea && <p>{t('caseDetail.scheduledArea')}</p>}
              {form.urgency && <p>{t('gates.urgencyPath')}</p>}
              <Row label={t('apply.step4.row.state')} value={form.state} />
              <Row label={t('apply.step4.row.district')} value={form.district} />
              <Row label={t('apply.step4.row.tehsil')} value={form.tehsil} />
              <Row label={t('apply.step4.row.village')} value={form.village} />
              <Row label={t('apply.step4.row.khasra')} value={form.khasraNo} />
              <Row label={t('apply.step4.row.area')} value={form.areaAcres ? `${form.areaAcres} ${t('common.unit.acres')}` : '—'} />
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

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-200">
          <button
            onClick={() => setStep((s) => s - 1)}
            disabled={step === 0}
            className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            ← {t('common.back')}
          </button>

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
              onClick={handleSubmit}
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