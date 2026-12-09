import { useEffect, useState } from 'react';
import { isAssignedReviewer } from '../../services/applicationService';
import {
  getAllParcels, getBoundaryGeometry, getCaseParcels, getGisHistory, getGisSummary, getOverlaps, getParcelOwners,
  importGeometry, reviewGis, sampleGeometryUrl, searchParcels,
} from '../../services/gisService';
import { useLanguage } from '../i18n/LanguageProvider';
import GisMapCanvas, { EMPTY_GEOMETRY } from '../map/GisMapCanvas';

const format = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
const area = (value) => value == null ? '—' : `${format.format(value.hectares)} ha · ${format.format(value.squareMetres)} m² · ${format.format(value.acres)} ac`;
const EMPTY_CASE = { parcels: EMPTY_GEOMETRY, boundary: EMPTY_GEOMETRY, overlaps: [], summary: null, history: [] };

export default function GisPanel({ app, actor, officer = false, workflow, revision = 0, onChange, showControls = true, useLeaflet = false, focusedParcel, field, showField, focusedField, onFieldSelect }) {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState(null);
  const [searching, setSearching] = useState(false);
  const [owners, setOwners] = useState(null);
  const [preview, setPreview] = useState(null);
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const scope = app?.id;
  const assignedSurveyor = officer && workflow?.currentStage.code === 'land_identification'
    && isAssignedReviewer(workflow, actor);
  const canImport = showControls && app && (assignedSurveyor || actor?.id === app.applicant.id);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    async function load() {
      if (!scope) return { ...EMPTY_CASE, parcels: await getAllParcels(controller.signal) };
      const history = await getGisHistory(scope, controller.signal);
      let boundary;
      try {
        boundary = await getBoundaryGeometry(scope, controller.signal);
      } catch (failure) {
        if (failure.response?.status === 404) return { ...EMPTY_CASE, history };
        throw failure;
      }
      const [parcels, summary, overlaps] = await Promise.all([
        getCaseParcels(scope, controller.signal), getGisSummary(scope, controller.signal), getOverlaps(scope, controller.signal),
      ]);
      return { parcels, boundary, summary, overlaps, history };
    }
    load().then((result) => {
      if (!controller.signal.aborted) {
        setData(result);
        setSelected((previous) => result.parcels.features.find((feature) =>
          feature.properties.id === (previous?.properties.id || Number(focusedParcel))) || previous);
      }
    }).catch(() => { if (!controller.signal.aborted) setError(t('gis.loadError')); });
    return () => controller.abort();
  }, [scope, revision, retry, t, focusedParcel]);

  useEffect(() => {
    const id = selected?.properties.id;
    if (!id) return;
    const controller = new AbortController();
    getParcelOwners(id, controller.signal)
      .then((people) => { if (!controller.signal.aborted) setOwners(people); })
      .catch(() => { if (!controller.signal.aborted) setOwners(false); });
    return () => controller.abort();
  }, [selected?.properties.id]);

  function choose(feature) {
    if (selected?.properties.id !== feature.properties.id) setOwners(null);
    setSelected(feature);
  }

  async function search(event) {
    event.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true);
    setActionError('');
    try {
      const result = await searchParcels(query.trim());
      const filtered = scope ? result.features.filter((feature) => data.parcels.features.some((candidate) =>
        candidate.properties.id === feature.properties.id)) : result.features;
      const enriched = filtered.map((feature) =>
        data.parcels.features.find((candidate) => candidate.properties.id === feature.properties.id) || feature);
      setMatches(enriched);
      if (enriched.length === 1) choose(enriched[0]);
    } catch (failure) {
      setActionError(failure.response?.data?.message || t('gis.loadError'));
    } finally {
      setSearching(false);
    }
  }

  async function run(action, refresh) {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      const response = await action();
      if (refresh) {
        setPreview(null);
        setRemarks('');
        setRetry((value) => value + 1);
        onChange?.();
      } else setPreview(response);
    } catch (failure) {
      setActionError(failure.response?.data?.message || t('gis.saveError'));
      if (failure.response?.status === 409) { setPreview(null); setRetry((value) => value + 1); }
    } finally {
      setBusy(false);
    }
  }

  const summary = data?.summary;
  const version = summary?.boundary.version;
  const overlapFeatures = data?.overlaps.map((record) => ({
    type: 'Feature', geometry: record.geometry, properties: { overlapType: record.type },
  }));
  const activeParcel = selected?.properties;

  return (
    <section className="card-gov p-5 space-y-4" aria-labelledby="case-gis">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 id="case-gis" className="font-semibold text-navy">{t('gis.title')}</h2>
          <p className="text-xs text-slate-600">{t('gis.synthetic')}</p>
        </div>
        {summary && <a className="text-sm font-semibold text-navy underline" href={sampleGeometryUrl(scope)}>{t('gis.sample')}</a>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}{' '}
        <button type="button" className="underline" onClick={() => setRetry((value) => value + 1)}>{t('login.demoRetry')}</button>
      </p>}
      {!error && !data && <p role="status">{t('common.loading')}</p>}
      {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
      {data && <>
        {app && !summary && <p className="text-sm text-slate-600">{t('gis.noBoundary')}</p>}
        {summary && <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['gis.proposed', summary.proposedArea == null ? '—' : `${format.format(summary.proposedArea)} ${summary.proposedUnit.toLowerCase()}`],
            ['gis.boundary', area(summary.boundary.calculatedArea)],
            ['gis.summed', area(summary.summedAffectedArea)],
            ['gis.unique', area(summary.uniqueAffectedArea)],
            ['gis.affected', `${summary.affectedParcelCount} (${summary.fullParcelCount} ${t('gis.layer.full')}, ${summary.partialParcelCount} ${t('gis.layer.partial')})`],
            ['gis.status', t(`documents.status.${summary.boundary.status}`)],
            ['gis.overlaps', `${summary.parcelOverlapCount} ${t('gis.parcelOverlaps')} · ${summary.applicationOverlapCount} ${t('gis.caseOverlaps')}`],
            ['gis.version', summary.boundary.version],
          ].map(([label, value]) => (
            <div className="rounded-lg bg-slate-50 p-3 text-sm" key={label}><dt className="text-slate-600">{t(label)}</dt><dd className="font-semibold">{value}</dd></div>
          ))}
        </dl>}
        {(!app || summary || preview) && <>
          <form className="flex gap-2 flex-wrap" onSubmit={search}>
            <input aria-label={t('gis.search')} placeholder={t('gis.search')} className="input-gov flex-1 min-w-52"
              maxLength={64} value={query} onChange={(event) => setQuery(event.target.value)} />
            <button className="btn-gov-primary disabled:opacity-50" type="submit" disabled={searching || !query.trim()}>
              {t(searching ? 'common.loading' : 'gis.find')}
            </button>
          </form>
          {matches && !matches.length && <p role="status" className="text-sm">{t('gis.noResults')}</p>}
          {matches?.length > 1 && <ul className="space-y-1">{matches.map((feature) => (
            <li key={feature.properties.id}><button type="button" className="text-navy underline" onClick={() => choose(feature)}>
              {feature.properties.khasraNumber} · {feature.properties.village}</button></li>
          ))}</ul>}
          <GisMapCanvas useLeaflet={useLeaflet} field={field} showField={showField} focusedField={focusedField} onFieldSelect={onFieldSelect} parcels={data.parcels} boundary={data.boundary} overlaps={{ type: 'FeatureCollection', features: overlapFeatures }}
            preview={preview?.preview} selected={selected} onSelect={(id) => {
              const feature = data.parcels.features.find((candidate) => candidate.properties.id === id);
              if (feature) choose(feature);
            }} />
          {data.overlaps.length > 0 && (
            <details className="rounded border border-red-200 p-3 text-sm text-red-900">
              <summary>{t('gis.overlapDetails')}</summary>
              <ul className="mt-2 list-disc ml-5">{data.overlaps.map((record) => (
                <li key={`${record.type}-${record.firstId}-${record.secondId}`}>
                  {t(record.type === 'PARCEL' ? 'gis.parcelOverlaps' : 'gis.caseOverlaps')} #{record.firstId} / #{record.secondId} · {area(record.area)}
                </li>
              ))}</ul>
            </details>
          )}
          {activeParcel && <div className="rounded-lg border border-slate-200 p-4 text-sm" aria-label={t('gis.parcelDetails')}>
            <h3 className="font-semibold text-navy">{t('gis.khasra')} {activeParcel.khasraNumber}</h3>
            <p className="text-slate-700">{activeParcel.ulpin} · {activeParcel.village}, {activeParcel.district}</p>
            <dl className="grid gap-2 sm:grid-cols-2 mt-2">
              {[
                ['gis.use', t(`gis.use.${activeParcel.landUseType}`)],
                ['gis.recorded', `${format.format(activeParcel.recordedAreaHectares)} ha`],
                ['gis.calculated', area(activeParcel.calculatedArea)],
                ['gis.affectedArea', area(activeParcel.affectedArea)],
                ['gis.percentage', activeParcel.affectedPercentage == null ? '—' : `${format.format(activeParcel.affectedPercentage)}%`],
                ['gis.acquisition', t(`gis.layer.${(activeParcel.acquisitionType || 'nearby').toLowerCase()}`)],
                ['gis.status', t(`documents.status.${activeParcel.verificationStatus}`)],
              ].map(([label, value]) => <div key={label}><dt className="text-slate-600">{t(label)}</dt><dd>{value}</dd></div>)}
            </dl>
            <h4 className="font-semibold text-navy mt-3">{t('gis.owners')}</h4>
            {owners === false ? <p role="alert">{t('gis.loadError')}</p> : owners == null ? <p>{t('common.loading')}</p>
              : owners.length ? <ul>{owners.map((owner) => (
                <li key={owner.id}>{owner.name} · {format.format(owner.ownershipShare)}% · {t(`gis.ownership.${owner.ownershipType}`)}</li>
              ))}</ul> : <p>{t('gis.noOwners')}</p>}
          </div>}
          <details className="rounded-lg border border-slate-200 p-3">
            <summary className="text-sm font-semibold text-navy">{t('gis.parcelList')}</summary>
            <ul className="max-h-52 overflow-y-auto grid gap-2 grid-cols-2 sm:grid-cols-4 pt-2">
              {data.parcels.features.map((feature) => <li key={feature.properties.id}>
                <button type="button" className="text-xs text-navy underline" onClick={() => choose(feature)}>{feature.properties.khasraNumber}</button>
              </li>)}
            </ul>
          </details>
        </>}
        {canImport && (
          <details className="border border-slate-200 rounded-lg p-3 text-sm">
            <summary className="font-semibold text-navy">{t('gis.import')}</summary>
            <form className="space-y-2 mt-2" onSubmit={(event) => {
              event.preventDefault();
              run(() => importGeometry(scope, 'preview', file), false);
            }}>
              <label className="block">{t('gis.file')}
                <input type="file" className="block" accept=".kml,.kmz,.geojson,.json" required onChange={(event) => {
                  setFile(event.target.files?.[0]); setPreview(null);
                }} />
              </label>
              <label className="block">{t('gis.name')}<input className="input-gov w-full" value={name} maxLength={150}
                onChange={(event) => setName(event.target.value)} /></label>
              <div className="flex flex-wrap gap-2">
                <button className="btn-gov-primary disabled:opacity-50" type="submit" disabled={busy || !file}>{t('gis.preview')}</button>
                {preview && <button className="btn-gov-primary disabled:opacity-50" type="button" disabled={busy || !name.trim()}
                  onClick={() => run(() => importGeometry(scope, 'commit', file, name.trim(), version), true)}>{t('gis.commit')}</button>}
              </div>
              {preview && <p role="status">{preview.filename} · {area(preview.calculatedArea)}</p>}
            </form>
          </details>
        )}
        {showControls && assignedSurveyor && summary?.boundary.status === 'PENDING_VERIFICATION' && (
          <div className="rounded border border-slate-200 p-3 text-sm space-y-2">
            <a className="text-navy underline" href="#case-documents">{t('gis.reviewDocuments')}</a>
            <label className="block">{t('workflow.remarks')}
              <textarea className="input-gov w-full" value={remarks} maxLength={1000}
                onChange={(event) => setRemarks(event.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="btn-gov-primary disabled:opacity-50" type="button" disabled={busy}
                onClick={() => run(() => reviewGis(scope, 'verify', version, remarks.trim()), true)}>{t('gis.verify')}</button>
              <button className="text-red-700 underline disabled:opacity-50" type="button" disabled={busy || !remarks.trim()}
                onClick={() => run(() => reviewGis(scope, 'reject', version, remarks.trim()), true)}>{t('gis.reject')}</button>
            </div>
          </div>
        )}
        {busy && <p role="status">{t('common.loading')}</p>}
        {app && <div className="text-sm"><h3 className="font-semibold text-navy">{t('gis.history')}</h3>
          {data.history.length ? <ul className="list-disc ml-5">{data.history.map((entry) => (
            <li key={entry.id}>{t(`documents.status.${entry.status}`)} · {entry.actorName} · v{entry.version}
              {' · '}{new Date(entry.verifiedAt).toLocaleString('en-IN')}{entry.remarks && ` · ${entry.remarks}`}</li>
          ))}</ul> : <p className="text-slate-600">{t('gis.noReviews')}</p>}
        </div>}
      </>}
    </section>
  );
}
