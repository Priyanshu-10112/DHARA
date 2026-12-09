import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getApplicationHistory, getPersistentApplication } from '../../services/applicationService';
import { readDemoUser } from '../../services/demoUserStorage';
import { useLanguage } from '../i18n/LanguageProvider';
import ActivityLog from '../ui/ActivityLog';
import DocumentPanel from './DocumentPanel';
import NoticePanel from './NoticePanel';
import GrievanceSummary from '../grievance/GrievanceSummary';
import FinancialSummary from '../financial/FinancialSummary';
import FieldSummary from '../field/FieldSummary';
import WorkflowPanel from './WorkflowPanel';
import PageHeader from '../ui/PageHeader';

const GisPanel = lazy(() => import('./GisPanel'));

const formatNumber = (value) => value == null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 }).format(value);
const formatDate = (value) => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '—';

export default function ApplicationReport({ officer = false }) {
  const { id } = useParams();
  const { t } = useLanguage();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [revision, setRevision] = useState(0);
  const [workflow, setWorkflow] = useState(null);

  useEffect(() => {
    setResult(null);
    setWorkflow(null);
  }, [id, retry]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    Promise.all([getPersistentApplication(id, controller.signal), getApplicationHistory(id, controller.signal)])
      .then(([app, history]) => { if (!controller.signal.aborted) setResult({ app, history }); })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setError(failure.response?.status === 404 ? 'track.detail.notFound' : 'applications.loadError');
        }
      });
    return () => controller.abort();
  }, [id, retry, revision]);

  if (error) return <div role="alert" className="p-6 text-center text-slate-600">
    {t(error)} {error === 'applications.loadError' && <button type="button" className="underline" onClick={() => setRetry((value) => value + 1)}>{t('login.demoRetry')}</button>}
  </div>;
  if (!result) return <div role="status" className="p-6 text-center">{t('common.loading')}</div>;

  const { app, history } = result;
  const details = app.details || {};
  const jurisdiction = (type) => app.jurisdictionPath.find((entry) => entry.type === type)?.name;
  const actor = readDemoUser();
  const refresh = () => setRevision((value) => value + 1);
  const area = details.proposedLandArea == null ? null
    : `${formatNumber(details.proposedLandArea)} ${t(details.areaUnit === 'HECTARES' ? 'applications.hectares' : 'common.unit.acres')}`;
  const cost = details.estimatedProjectCost == null ? null
    : `₹${formatNumber(details.estimatedProjectCost)}${details.estimatedProjectCost >= 10000000 ? ` (₹${formatNumber(details.estimatedProjectCost / 10000000)} crore)` : ''}`;
  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader title={details.projectName || t('applications.untitled')}
        subtitle={`${app.caseNumber || `#${app.id}`} · ${t('applications.demo')}`}
        breadcrumbs={[{ label: t(officer ? 'officerDashboard.title' : 'track.list.title'), to: officer ? '/officer' : '/track' },
          { label: app.caseNumber || t('applications.DRAFT') }]}
        right={app.status === 'DRAFT' && actor.id === app.applicant.id
          && <Link className="btn-gov-saffron !text-sm" to={`/apply?draft=${app.id}`}>{t('applications.editDraft')}</Link>} />
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <section className="card-gov p-5">
          <h2 className="font-semibold text-navy mb-2">{t(`applications.${app.status}`)}</h2>

        </section>
        {app.status === 'SUBMITTED' && <WorkflowPanel key={app.id} app={app} officer={officer} actor={actor}
          revision={revision} onSnapshot={setWorkflow} onChange={refresh} />}
        <DocumentPanel key={`documents-${app.id}`} app={app} officer={officer} actor={actor}
          workflow={workflow} revision={revision} onChange={refresh} />
        {app.status === 'SUBMITTED' && <FieldSummary key={`field-${app.id}`} app={app} revision={revision} />}
        {app.status === 'SUBMITTED' && <FinancialSummary key={`financial-${app.id}`} app={app} revision={revision} />}
        {app.status === 'SUBMITTED' && <GrievanceSummary key={`grievances-${app.id}`} app={app} actor={actor} revision={revision} />}
        {app.status === 'SUBMITTED' && <NoticePanel key={`notices-${app.id}`} app={app} officer={officer}
          actor={actor} workflow={workflow} revision={revision} onChange={refresh} />}
        {app.status === 'SUBMITTED' && <>
          <Link className="inline-block text-sm font-semibold text-navy underline"
            to={`/map?case=${encodeURIComponent(app.caseNumber)}`}>{t('gis.openMap')}</Link>
          <Suspense fallback={<p role="status">{t('common.loading')}</p>}>
            <GisPanel key={`gis-${app.id}`} app={app} officer={officer} actor={actor}
              workflow={workflow} revision={revision} onChange={refresh} />
          </Suspense>
        </>}
        <Details title={t('caseDetail.acquisitionDetails')} rows={[
          [t('caseDetail.projectType'), details.projectType && t(details.projectType === 'HIGHWAY' ? 'applications.highwayInfrastructure' : `projectType.${details.projectType.toLowerCase()}`)],
          [t('caseDetail.purpose'), details.purpose],
          [t('applications.description'), details.description],
          [t('caseDetail.landArea'), area],
          [t('apply.step0.cost'), cost],
          [t('applications.parcels'), details.estimatedParcels],
          [t('applications.families'), details.estimatedFamilies],
        ]} />
        <Details title={t('caseDetail.landDetails')} rows={[
          [t('applications.country'), jurisdiction('COUNTRY')],
          [t('apply.step1.state'), jurisdiction('STATE')],
          [t('apply.step1.district'), jurisdiction('DISTRICT')],
          [t('apply.step1.tehsil'), jurisdiction('TEHSIL')],
          [t('apply.step1.village'), details.village || jurisdiction('VILLAGE')],
          [t('caseDetail.land.khasra'), details.khasraNo],
        ]} />
        <Details title={t('caseDetail.applicant')} rows={[
          [t('caseDetail.applicantName'), app.applicant.name],
          [t('applications.organization'), details.applicantOrganization || app.applicant.organization],
          [t('caseDetail.email'), app.applicant.email],
          [t('apply.step2.pia'), details.piaName],
          [t('apply.step2.contact'), details.piaContact],
          [t('apply.step2.email'), details.piaEmail],
          [t('apply.step2.sia'), details.siaConducted == null ? null : t(details.siaConducted ? 'apply.step2.siaYes' : 'apply.step2.siaNo')],
          [t('applications.hearing'), details.publicHearingDate],
          [t('applications.createdAt'), formatDate(app.createdAt)],
          [t('applications.submittedAt'), formatDate(app.submittedAt)],
        ]} />
        <ActivityLog entries={history.map((entry) => ({
          time: entry.createdAt,
          action: t(`applications.action.${entry.action}`),
          role: entry.actorName,
        }))} />
      </div>
    </div>
  );
}

function Details({ title, rows }) {
  return (
    <section className="card-gov p-5">
      <h2 className="font-semibold text-navy mb-3">{title}</h2>
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
        {rows.map(([label, value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd>{value ?? '—'}</dd></div>)}
      </dl>
    </section>
  );
}
