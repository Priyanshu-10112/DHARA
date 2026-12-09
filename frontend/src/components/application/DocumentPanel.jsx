import { useEffect, useRef, useState } from 'react';
import { isAssignedReviewer } from '../../services/applicationService';
import {
  decideDocument, downloadUrl, getDecisions, getDocumentRequirements, getDocuments, getDocumentStages,
  getDocumentTypes, getPreview, getVersions, uploadDocument, uploadVersion,
} from '../../services/documentService';
import { useLanguage } from '../i18n/LanguageProvider';

const accept = '.pdf,.png,.jpg,.jpeg';
const emptyUpload = { title: '', documentTypeCode: '', workflowStageCode: '', description: '', remarks: '' };
const formatTime = (date) => new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
const formatSize = (size) => size >= 1024 * 1024 ? `${(size / (1024 * 1024)).toFixed(1)} MB` : `${(size / 1024).toFixed(1)} KB`;
const actionStyle = 'text-sm font-semibold text-navy underline underline-offset-2 disabled:opacity-50';

function errorMessage(error, fallback) {
  const problem = error.response?.data;
  return [problem?.message || fallback, ...(problem?.fieldErrors || []).map(({ field, message }) => `${field}: ${message}`)].join(' ');
}

export default function DocumentPanel({ app, actor, officer, workflow, revision, onChange }) {
  const { t } = useLanguage();
  const [catalog, setCatalog] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const previewButton = useRef(null);
  const canReview = officer && isAssignedReviewer(workflow, actor);
  const canUpload = actor.id === app.applicant.id || canReview;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getDocumentTypes(controller.signal), getDocumentStages(controller.signal)])
      .then(([types, stages]) => { if (!controller.signal.aborted) setCatalog({ types, stages }); })
      .catch(() => { if (!controller.signal.aborted) setError('documents.loadError'); });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    Promise.all([getDocuments(app.id, controller.signal), getDocumentRequirements(app.id, controller.signal)])
      .then(([documents, requirements]) => {
        if (!controller.signal.aborted) setData({ documents, requirements });
      })
      .catch(() => { if (!controller.signal.aborted) setError('documents.loadError'); });
    return () => controller.abort();
  }, [app.id, revision, retry]);

  function showPreview(document, button) {
    previewButton.current = button;
    setPreview(document);
  }

  function closePreview() {
    setPreview(null);
    previewButton.current?.focus();
  }

  const groups = new Map();
  for (const document of data?.documents || []) {
    if (!groups.has(document.stageCode)) groups.set(document.stageCode, []);
    groups.get(document.stageCode).push(document);
  }

  return (
    <section className="card-gov p-5 space-y-4" aria-labelledby="case-documents">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 id="case-documents" className="font-semibold text-navy">{t('documents.title')}</h2>
        {canUpload && catalog && <button className={actionStyle} type="button" onClick={() => setUploadOpen((open) => !open)}
          aria-expanded={uploadOpen}>{t('documents.upload')}</button>}
      </div>

      {error && <p role="alert" className="text-sm text-red-700">
        {t(error)} <button type="button" className={actionStyle} onClick={() => setRetry((value) => value + 1)}>{t('login.demoRetry')}</button>
      </p>}

      {canUpload && catalog && uploadOpen && <UploadForm catalog={catalog} defaultStage={app.stageKey}
        onSubmit={(fields, progress) => uploadDocument(app.id, fields, progress)}
        onComplete={() => { setUploadOpen(false); onChange(); }} />}

      {!error && !data && <p role="status" className="text-sm text-slate-600">{t('common.loading')}</p>}
      {Boolean(data?.requirements.length) && (
        <div className="border border-slate-200 rounded-lg p-3">
          <h3 className="text-sm font-semibold text-navy">{t('documents.required')}</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {data.requirements.map((rule) => (
              <li key={`${rule.evidenceStageCode}-${rule.documentTypeCode}`}>
                {rule.displayName} · <span className={rule.state === 'SATISFIED' ? 'text-green-700' : 'text-amber-800'}>
                  {t(`documents.status.${rule.state}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {data && !groups.size && <p className="text-sm text-slate-600">{t('documents.empty')}</p>}
      {[...groups].map(([stage, documents]) => (
        <div key={stage}>
          <h3 className="text-sm font-semibold text-navy mb-2">{documents[0].stageName}</h3>
          <ul className="space-y-2">
            {documents.map((document) => {
              const isStageEvidence = stage === workflow?.currentStage.code || data.requirements.some((rule) =>
                rule.evidenceStageCode === stage && rule.documentTypeCode === document.category.code);
              return <DocumentCard key={document.id} document={document} canReview={canReview && isStageEvidence}
                canUpload={canUpload} showPreview={showPreview} onChange={onChange} />;
            })}
          </ul>
        </div>
      ))}
      {preview && <Preview document={preview} close={closePreview} />}
    </section>
  );
}

function DocumentCard({ document, canReview, canUpload, showPreview, onChange }) {
  const { t } = useLanguage();
  const [mode, setMode] = useState('');
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState(null);
  const version = document.currentVersion;

  useEffect(() => {
    if (mode !== 'history') return;
    const controller = new AbortController();
    setHistory(null);
    Promise.all([getVersions(document.id, controller.signal), getDecisions(document.id, controller.signal)])
      .then(([versions, decisions]) => { if (!controller.signal.aborted) setHistory({ versions, decisions }); })
      .catch(() => { if (!controller.signal.aborted) setError(t('documents.loadError')); });
    return () => controller.abort();
  }, [mode, document.id, document.version, t]);

  function select(next) {
    setMode((previous) => previous === next ? '' : next);
    setRemarks('');
    setError('');
  }

  async function decide(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await decideDocument(document.id, mode, { expectedVersionId: version.id, remarks: remarks.trim() });
      setMode('');
      onChange();
    } catch (failure) {
      setError(errorMessage(failure, t('documents.saveError')));
      if (failure.response?.status === 409) onChange();
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-lg border border-slate-200 px-4 py-3 space-y-2">
      <div className="flex flex-wrap justify-between gap-2">
        <h4 className="text-sm font-semibold text-slate-900">{document.title}</h4>
        <span className="text-xs rounded bg-slate-100 text-slate-700 px-2 py-1">{t(`documents.status.${document.status}`)}</span>
      </div>
      <p className="text-xs text-slate-600">{document.category.displayName} · {formatSize(version.fileSize)}
        {' · '}{t('documents.version')} {version.versionNumber}
        {document.demonstrationSample && ` · ${t('documents.sample')}`}</p>
      <p className="text-xs text-slate-600">{t('documents.uploadedBy')} {version.uploadedBy.name} · {formatTime(version.createdAt)}</p>
      {document.decision && <p className="text-xs text-slate-700">
        {t('documents.reviewedBy')} {document.decision.actor.name} · {formatTime(document.decision.createdAt)}
        {document.decision.remarks && ` · ${document.decision.remarks}`}
      </p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className={actionStyle} type="button" onClick={(event) => showPreview(document, event.currentTarget)}>{t('documents.preview')}</button>
        <a className={actionStyle} href={downloadUrl(document.id)}>{t('documents.download')}</a>
        <button className={actionStyle} type="button" onClick={() => select('history')} disabled={busy}>{t('documents.history')}</button>
        {canUpload && <button className={actionStyle} type="button" onClick={() => select('version')} disabled={busy}>{t('documents.newVersion')}</button>}
        {canReview && document.status === 'PENDING_VERIFICATION' && <>
          <button className={actionStyle} type="button" onClick={() => select('verify')} disabled={busy}>{t('documents.verify')}</button>
          <button className={actionStyle} type="button" onClick={() => select('reject')} disabled={busy}>{t('documents.reject')}</button>
        </>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {(mode === 'verify' || mode === 'reject') && canReview && document.status === 'PENDING_VERIFICATION' && (
        <form className="space-y-2" onSubmit={decide}>
          <label className="block text-sm">{t(mode === 'reject' ? 'documents.requiredRemarks' : 'documents.remarks')}
            <textarea className="input-gov w-full mt-1" maxLength={1000} required={mode === 'reject'} value={remarks}
              onChange={(event) => setRemarks(event.target.value)} />
          </label>
          <button className="btn-gov-primary disabled:opacity-50" type="submit" disabled={busy || (mode === 'reject' && !remarks.trim())}>
            {t(busy ? 'common.loading' : mode === 'verify' ? 'documents.confirmVerify' : 'documents.confirmReject')}
          </button>
        </form>
      )}
      {mode === 'version' && canUpload && (
        <UploadForm onSubmit={(fields, progress) => uploadVersion(document.id, {
          file: fields.file, remarks: fields.remarks, expectedVersionId: version.id,
        }, progress)} onComplete={() => { setMode(''); onChange(); }} />
      )}
      {mode === 'history' && (
        <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-2">
          {!history && !error && <p role="status">{t('common.loading')}</p>}
          {history?.versions.map((item) => (
            <p key={item.id}>{t('documents.version')} {item.versionNumber} · {item.filename} · {item.uploadedBy.name}
              {' · '}{formatTime(item.createdAt)}{' · '}
              <a href={downloadUrl(document.id, item.id)} className={actionStyle}>{t('documents.download')}</a>
            </p>
          ))}
          <h5 className="font-semibold text-navy">{t('documents.verificationHistory')}</h5>
          {history?.decisions.map((entry) => (
            <p key={entry.id}>{t('documents.version')} {entry.versionNumber} · {t(`documents.status.${entry.status}`)}
              {' · '}{entry.actor.name} · {formatTime(entry.createdAt)}{entry.remarks && ` · ${entry.remarks}`}
            </p>
          ))}
        </div>
      )}
    </li>
  );
}

function UploadForm({ catalog, defaultStage, onSubmit, onComplete }) {
  const { t } = useLanguage();
  const [fields, setFields] = useState({ ...emptyUpload, workflowStageCode: defaultStage || '' });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(null);
  const [error, setError] = useState('');
  const set = (name) => (event) => setFields((current) => ({ ...current, [name]: event.target.value }));

  async function save(event) {
    event.preventDefault();
    if (busy || !file) return;
    setBusy(true);
    setPercent(null);
    setError('');
    try {
      await onSubmit({ ...fields, file }, ({ progress }) => {
        if (progress != null) setPercent(Math.round(progress * 100));
      });
      onComplete();
    } catch (failure) {
      setError(errorMessage(failure, t('documents.saveError')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="bg-slate-50 rounded-lg p-3 space-y-3 text-sm">
      {catalog && <div className="grid gap-2 sm:grid-cols-2">
        <label>{t('documents.name')}<input className="input-gov w-full" required maxLength={180} value={fields.title} onChange={set('title')} /></label>
        <label>{t('documents.category')}
          <select className="input-gov w-full" required value={fields.documentTypeCode} onChange={set('documentTypeCode')}>
            <option value="">{t('documents.choose')}</option>
            {catalog.types.map((type) => <option key={type.code} value={type.code}>{type.displayName}</option>)}
          </select>
        </label>
        <label>{t('documents.stage')}
          <select className="input-gov w-full" required value={fields.workflowStageCode} onChange={set('workflowStageCode')}>
            <option value="">{t('documents.choose')}</option>
            {catalog.stages.map((stage) => <option key={stage.code} value={stage.code}>{stage.displayName}</option>)}
          </select>
        </label>
        <label>{t('documents.description')}<input className="input-gov w-full" maxLength={2000} value={fields.description} onChange={set('description')} /></label>
      </div>}
      <label className="block">{t('documents.file')}<input className="block" type="file" accept={accept} required
        onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
      <label className="block">{t('documents.remarks')}<input className="input-gov w-full" maxLength={1000} value={fields.remarks}
        onChange={set('remarks')} /></label>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {busy && percent != null && <progress max={100} value={percent} aria-label={t('documents.uploading')} />}
      <button className="btn-gov-primary disabled:opacity-50" type="submit" disabled={busy || !file}>
        {t(busy ? 'documents.uploading' : catalog ? 'documents.saveUpload' : 'documents.saveVersion')}
      </button>
    </form>
  );
}

function Preview({ document, close }) {
  const { t } = useLanguage();
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    dialogRef.current.showModal();
    const controller = new AbortController();
    let objectUrl;
    getPreview(document.id, controller.signal).then((blob) => {
      if (!controller.signal.aborted) {
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      }
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [document.id]);

  return (
    <dialog ref={dialogRef} aria-labelledby="document-preview-title" onCancel={(event) => { event.preventDefault(); close(); }}
      className="m-auto w-[min(95vw,70rem)] max-h-[92vh] rounded-xl p-4 shadow-xl backdrop:bg-slate-900/60">
      <div className="flex justify-between items-center gap-3 mb-3">
        <h3 id="document-preview-title" className="font-semibold text-navy">{document.title}</h3>
        <button type="button" className={actionStyle} onClick={close}>{t('documents.closePreview')}</button>
      </div>
      {error && <p role="alert" className="text-red-700">{t('documents.previewError')}</p>}
      {!url && !error && <p role="status">{t('common.loading')}</p>}
      {url && (document.currentVersion.contentType === 'application/pdf'
        ? <iframe className="w-full h-[72vh] border border-slate-200" src={url} title={document.title} />
        : <img src={url} alt={document.title} className="max-h-[72vh] mx-auto object-contain" />)}
    </dialog>
  );
}
