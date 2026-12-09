import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import GisPanel from '../../components/application/GisPanel';
import { getPersistentApplication, listApplications } from '../../services/applicationService';
import { readDemoUser } from '../../services/demoUserStorage';
import { fieldGet,fieldRead,fieldUrl,fieldCase,fieldError } from '../../services/fieldService';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function PersistentMapView() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const selected = params.get('case');
  const focusedParcel = params.get('parcel');
  const requestedInspection = params.get('inspection');
  const showField = params.get('field') === '1' || !!requestedInspection;
  const [field,setField] = useState(null);
  const [marker,setMarker] = useState(null);
  const [fieldErrorMessage,setFieldErrorMessage] = useState('');
  const [markerEvidence,setMarkerEvidence] = useState([]);
  const [cases, setCases] = useState([]);
  const [application, setApplication] = useState(undefined);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setApplication(undefined);
    Promise.all([
      listApplications({ status: 'SUBMITTED', size: 100, sort: 'id,asc', signal: controller.signal }),
      selected && selected !== 'all' ? getPersistentApplication(selected, controller.signal) : null,
    ]).then(([page, requested]) => {
      if (controller.signal.aborted) return;
      setCases(requested && !page.items.some((app) => app.id === requested.id) ? [requested, ...page.items] : page.items);
      setApplication(selected === 'all' ? null : requested || page.items[0] || null);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [selected]);

  useEffect(() => {
    if (!application?.id) { setField(null); setMarker(null); setFieldErrorMessage(''); return undefined; }
    const controller = new AbortController();
    setFieldErrorMessage('');
    fieldGet(`${fieldCase(application.id)}/field-map`,controller.signal).then((value) => {
      if (!controller.signal.aborted) {
        setField(value);
        setMarker(value.features.find((item) => item.properties.kind === 'INSPECTION' && String(item.properties.id) === requestedInspection) || null);
      }
    }).catch((failure) => { if (!controller.signal.aborted) setFieldErrorMessage(fieldError(failure)); });
    return () => controller.abort();
  },[application?.id,requestedInspection]);

  useEffect(() => {
    setMarkerEvidence([]);
    if (marker?.properties.kind !== 'INSPECTION') return undefined;
    const controller=new AbortController();
    fieldRead(`/inspections/${marker.properties.id}/evidence`,controller.signal)
      .then((items) => { if (!controller.signal.aborted) setMarkerEvidence(items); })
      .catch((failure) => { if (!controller.signal.aborted) setFieldErrorMessage(fieldError(failure)); });
    return () => controller.abort();
  },[marker]);

  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader title={t('gis.landMap')} subtitle={t('gis.synthetic')} breadcrumbs={[{ label: t('gis.landMap') }]} />
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <label className="block text-sm text-slate-700">{t('gis.caseFilter')}
          <select className="input-gov block mt-1" value={application?.caseNumber || 'all'}
            onChange={(event) => setParams({ case: event.target.value })}>
            <option value="all">{t('gis.allParcels')}</option>
            {cases.map((app) => <option key={app.id} value={app.caseNumber}>{app.details?.projectName || app.caseNumber}</option>)}
          </select>
        </label>
        {error ? <p role="alert" className="text-red-700">{t('gis.loadError')}</p>
          : application === undefined ? <p role="status">{t('common.loading')}</p>
            : <GisPanel key={application?.id || 'all'} app={application} actor={readDemoUser()} showControls={false} useLeaflet focusedParcel={focusedParcel}
              field={field} showField={showField} focusedField={requestedInspection ? marker : null} onFieldSelect={setMarker} />}
        {fieldErrorMessage && <p role="alert" className="text-sm text-red-700">{fieldErrorMessage}</p>}
        {marker && <section className="card-gov p-4 space-y-2 text-sm" aria-label="Selected field location">
          <h2 className="font-semibold text-navy">{marker.properties.reference} · {marker.properties.status.replaceAll('_',' ')}</h2>
          <p>{[marker.properties.officer,marker.properties.date,marker.properties.category?.replaceAll('_',' '),marker.properties.title].filter(Boolean).join(' · ')}</p>
          {marker.properties.spatialResult === 'OUTSIDE' && <p className="text-red-700">Outside the expected parcel</p>}
          {marker.properties.taskId && <Link className="underline text-navy"
            to={`/field?case=${encodeURIComponent(application.caseNumber)}&task=${marker.properties.taskId}`}>Open field task</Link>}
          <div className="flex flex-wrap gap-3">{markerEvidence.map((item) => <a key={item.id} className="underline text-navy"
            href={fieldUrl(`/field-evidence/${item.id}/preview`)} target="_blank" rel="noreferrer">Preview evidence · {item.filename}</a>)}</div>
        </section>}
      </div>
    </div>
  );
}
