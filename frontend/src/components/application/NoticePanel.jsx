import { useEffect, useState } from 'react';
import { isAssignedReviewer } from '../../services/applicationService';
import {
  caseNotices, generateNotice, noticeAction, noticeDetails, noticeFileUrl, noticeTypes, reviseNotice, supportingDocumentUrl,
} from '../../services/noticeService';

const CHANNELS = [
  ['DEMO_GAZETTE', 'Demo gazette'], ['DHARA_PUBLIC_PORTAL', 'DHARA public portal'],
  ['DEMO_LOCAL_NOTICE_BOARD', 'Demo local notice board'], ['DEMO_NEWSPAPER_RECORD', 'Demo newspaper record'],
];
const statusLabel = (key) => key.toLowerCase().replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
const failureMessage = (failure) => failure.response?.data?.violations?.map((item) => item.message).join(' ')
  || failure.response?.data?.message || 'The notice request could not be completed.';

function NoticeCard({ notice, canManage, onChange }) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(notice.title);
  const [content, setContent] = useState(notice.content);
  const [remarks, setRemarks] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [channels, setChannels] = useState(() => notice.required_channels
    ? notice.required_channels.split(',') : ['DHARA_PUBLIC_PORTAL']);
  const [dates, setDates] = useState({});
  const id = notice.id;

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    noticeDetails(id, controller.signal).then((value) => {
      if (!controller.signal.aborted) setDetails(value);
    }).catch((failure) => { if (!controller.signal.aborted) setError(failureMessage(failure)); });
    return () => controller.abort();
  }, [id, notice.revision, open]);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError('');
    const expected = { expectedVersion: notice.current_version, revision: notice.revision, remarks: remarks.trim() || undefined };
    try {
      const result = action === 'revise'
        ? await reviseNotice(id, { ...expected, title: title.trim(), content: content.trim() })
        : await noticeAction(id, action, action === 'publish'
          ? { ...expected, channels, ...dates } : expected);
      setConfirm(null);
      setEdit(false);
      setRemarks('');
      onChange(result);
    } catch (failure) {
      setError(failureMessage(failure));
      if (failure.response?.status === 409) onChange();
    } finally {
      setBusy(false);
    }
  }

  const [associations, publications, versions, history] = details || [];
  const editable = ['DRAFT', 'REJECTED', 'PUBLISHED'].includes(notice.status);
  return <article className="rounded-lg border border-slate-200 p-4 space-y-3">
    <div className="flex flex-wrap justify-between gap-2">
      <div>
        <h3 className="text-sm font-semibold text-navy">{notice.title}</h3>
        <p className="text-xs text-slate-600">{notice.reference} · {notice.stage_name} · Version {notice.current_version}</p>
      </div>
      <span className="self-start rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-navy">{statusLabel(notice.status)}</span>
    </div>
    <div className="flex flex-wrap gap-4 text-sm text-navy">
      <a className="underline" target="_blank" rel="noreferrer" href={noticeFileUrl(id, 'preview')}>Preview PDF</a>
      <a className="underline" href={noticeFileUrl(id, 'download')}>Download PDF</a>
      <button type="button" aria-expanded={open} className="underline" onClick={() => setOpen(!open)}>
        {open ? 'Hide notice details' : 'Review notice details'}
      </button>
    </div>
    {open && <>
      <p className="whitespace-pre-line rounded bg-slate-50 p-3 text-sm">{notice.content}</p>
      {details ? <div className="space-y-2 text-sm">
        <p>{associations.parcels.length} associated land parcels{associations.parcels.length > 0 && (
          <> · Khasra {associations.parcels.map((parcel) => parcel.khasra_number).join(', ')}</>
        )}</p>
        {!!associations.documents.length && <div>Supporting evidence
          <ul className="pl-4 list-disc">{associations.documents.map((doc) => <li key={doc.id}>
            <a className="underline" href={supportingDocumentUrl(doc.id, doc.document_version_id)}>{doc.title}</a>
          </li>)}</ul>
        </div>}
        {!!publications.length && <div className="rounded bg-slate-50 p-3">
          <h4 className="font-semibold text-navy">Simulated publication history</h4>
          <ul className="space-y-1">{publications.map((publication) => <li key={publication.reference}>
            <strong>{publication.reference}</strong> · {CHANNELS.find(([key]) => key === publication.channel)?.[1]} · Published {publication.publication_date} · Effective {publication.effective_date}
            {publication.objection_deadline && <> · Objection deadline {publication.objection_deadline}</>}
            {publication.hearing_date && <> · Hearing {publication.hearing_date}</>}
            {publication.remaining_days !== null && <> · {statusLabel(publication.deadline_status)} ({publication.remaining_days} days)</>}
          </li>)}</ul>
        </div>}
        <details><summary className="cursor-pointer font-medium text-navy">Versions and activity</summary>
          <ul>{versions.map((item) => <li key={item.version}>
            <a className="underline" href={noticeFileUrl(id, `versions/${item.version}/download`)}>Download version {item.version}</a>
            {item.remarks && <> · {item.remarks}</>}
          </li>)}</ul>
          <ul>{history.map((item, index) => <li key={index}>
            {statusLabel(item.action)} · {item.actor}{item.remarks && <> · {item.remarks}</>}
          </li>)}</ul>
        </details>
      </div> : !error && <p role="status" className="text-sm">Loading notice details…</p>}
      {canManage && <div className="space-y-3 border-t border-slate-200 pt-3">
        {edit && <div className="space-y-2">
          <label className="block text-sm">Notice title<input className="input-gov block w-full" value={title} maxLength={180} onChange={(event) => setTitle(event.target.value)} /></label>
          <label className="block text-sm">Notice content<textarea className="input-gov block w-full" rows={6} value={content} maxLength={12000}
            onChange={(event) => setContent(event.target.value)} /></label>
          <button type="button" className="btn-gov-primary" disabled={busy || !title.trim() || !content.trim()} onClick={() => run('revise')}>Save new version</button>
        </div>}
        <label className="block text-sm">Officer remarks<textarea className="input-gov block w-full" value={remarks} maxLength={1000}
          onChange={(event) => setRemarks(event.target.value)} /></label>
        <div className="flex flex-wrap gap-3 text-sm text-navy">
          {editable && <button type="button" className="underline" onClick={() => { setTitle(notice.title); setContent(notice.content); setEdit(!edit); }}>
            {notice.status === 'PUBLISHED' ? 'Prepare replacement' : 'Revise notice'}
          </button>}
          {notice.status === 'DRAFT' && <button type="button" disabled={busy} className="btn-gov-primary" onClick={() => run('submit-review')}>Submit for review</button>}
          {notice.status === 'PENDING_REVIEW' && <>
            <button type="button" disabled={busy} className="btn-gov-primary" onClick={() => run('approve')}>Approve notice</button>
            <button type="button" disabled={busy || !remarks.trim()} className="underline text-red-700" onClick={() => run('reject')}>Reject notice</button>
          </>}
          {notice.status === 'APPROVED' && <button type="button" disabled={busy} className="btn-gov-primary" onClick={() => setConfirm('publish')}>Record simulated publication</button>}
          {notice.status === 'PUBLISHED' && <button type="button" disabled={busy || !remarks.trim()} className="underline text-red-700" onClick={() => setConfirm('withdraw')}>Withdraw publication</button>}
        </div>
        {confirm && <div role="dialog" aria-label={confirm === 'publish' ? 'Confirm simulated publication' : 'Confirm withdrawal'}
          className="rounded border border-slate-300 bg-slate-50 p-3 space-y-2 text-sm">
          <p>{confirm === 'publish' ? 'Record publication in the selected demonstration channels?' : 'Withdraw this publication from the public notice register?'}</p>
          {confirm === 'publish' && <>
            <fieldset className="flex flex-wrap gap-3"><legend>Publication channels</legend>
              {CHANNELS.map(([key, label]) => <label key={key} className="flex gap-2">
                <input type="checkbox" checked={channels.includes(key)} onChange={(event) => setChannels(event.target.checked
                  ? [...channels, key] : channels.filter((channel) => channel !== key))} />{label}
              </label>)}
            </fieldset>
            <div className="flex flex-wrap gap-3">
              {[['effectiveDate', 'Effective date'], ...(notice.response_days != null ? [['objectionDeadline', 'Objection deadline']] : []),
                ...(notice.hearing_applicable ? [['hearingDate', 'Hearing date']] : [])].map(([key, label]) => <label key={key}>
                {label}<input className="input-gov block" type="date" value={dates[key] || ''} onChange={(event) => setDates({
                  ...dates, [key]: event.target.value || undefined,
                })} />
              </label>)}
            </div>
          </>}
          <div className="flex gap-3">
            <button type="button" disabled={busy || (confirm === 'publish' && !channels.length)} className="btn-gov-primary" onClick={() => run(confirm)}>
              {confirm === 'publish' ? 'Confirm simulated publication' : 'Confirm withdrawal'}
            </button>
            <button type="button" disabled={busy} className="underline" onClick={() => setConfirm(null)}>Cancel</button>
          </div>
        </div>}
      </div>}
    </>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </article>;
}

export default function NoticePanel({ app, actor, workflow, officer, revision, onChange }) {
  const [items, setItems] = useState(null);
  const [types, setTypes] = useState([]);
  const [typeCode, setTypeCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stageOnly, setStageOnly] = useState(officer);
  const manage = officer && isAssignedReviewer(workflow, actor);
  const stage = workflow?.currentStage?.code;

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([caseNotices(app.id, controller.signal), noticeTypes(controller.signal)]).then(([notices, catalog]) => {
      if (!controller.signal.aborted) { setItems(notices); setTypes(catalog); }
    }).catch((failure) => { if (!controller.signal.aborted) setError(failureMessage(failure)); });
    return () => controller.abort();
  }, [app.id, revision]);

  async function generate(event) {
    event.preventDefault();
    if (busy || !typeCode) return;
    setBusy(true);
    setError('');
    try {
      await generateNotice(app.id, typeCode);
      onChange();
    } catch (failure) {
      setError(failureMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const shown = items?.filter((notice) => !stageOnly || !stage || notice.stage_code === stage);
  const options = types.filter((entry) => entry.stage_code === stage);
  function canManageNotice(notice) {
    if (!officer || workflow?.status !== 'ACTIVE') return false;
    if (notice.stage_code === stage) return manage;
    if (notice.status !== 'PUBLISHED' && !notice.replaces_id) return false;
    const record = workflow.stages.find((entry) => entry.stage.code === notice.stage_code);
    if (record?.status !== 'COMPLETED') return false;
    return record.assignedUser ? record.assignedUser.id === actor.id : record.stage.responsibleRoleCode === actor.role;
  }

  return <section aria-labelledby="case-notices" className="card-gov p-5 space-y-4">
    <div className="flex flex-wrap justify-between gap-2">
      <div><h2 id="case-notices" className="font-semibold text-navy">Notices and Gazettes</h2>
        <p className="text-xs text-slate-600">Simulated publications for this case</p></div>
      {officer && <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={stageOnly} onChange={(event) => setStageOnly(event.target.checked)} />Current stage only
      </label>}
    </div>
    {manage && options.length > 0 && <form className="flex flex-wrap gap-2" onSubmit={generate}>
      <select aria-label="Notice category" value={typeCode} className="input-gov" onChange={(event) => setTypeCode(event.target.value)}>
        <option value="">Select a notice category</option>
        {options.map((entry) => <option key={entry.code} value={entry.code}>{entry.name}</option>)}
      </select>
      <button className="btn-gov-primary" disabled={busy || !typeCode}>Generate notice</button>
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {shown == null ? !error && <p role="status" className="text-sm">Loading notices…</p>
      : shown.length ? shown.map((notice) => <NoticeCard key={notice.id} notice={notice}
        canManage={canManageNotice(notice)} onChange={onChange} />)
        : <p className="text-sm text-slate-600">No notices are available for this view.</p>}
  </section>;
}
