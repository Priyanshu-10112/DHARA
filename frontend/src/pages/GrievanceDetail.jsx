import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import GrievanceStatus, { dateTime, indiaToday, statusText } from '../components/grievance/GrievanceLabels';
import { getDocuments } from '../services/documentService';
import { readDemoUser } from '../services/demoUserStorage';
import {
  getGrievance, grievanceAction, grievanceError, grievanceEvidenceUrl, grievanceOfficers, grievanceRelated,
  hearingAction, GRIEVANCE_OFFICER_ROLES, uploadGrievanceFile,
} from '../services/grievanceService';

const FINAL=['RESOLVED','REJECTED','CLOSED'];
const OUTCOMES=['ACCEPTED','PARTIALLY_ACCEPTED','REFERRED_TO_OTHER_AUTHORITY','WITHDRAWN_BY_COMPLAINANT'];
const reasons = {
  acknowledge:'Acknowledgement message', 'start-review':'Review remarks', 'request-information':'Information needed',
  reopen:'Justification for reopening', close:'Closure remarks', assign:'Assignment reason',
  reassign:'Reassignment reason', escalate:'Escalation reason', cancel:'Cancellation reason', reschedule:'Rescheduling reason',
  complete:'Hearing remarks', hearings:'Hearing remarks',
};
const labels = {
  acknowledge:'Acknowledge grievance', 'start-review':'Start review', 'request-information':'Request information',
  responses:'Record officer response', reopen:'Request reopening', close:'Close grievance',
  assign:'Assign officer', reassign:'Reassign officer', escalate:'Escalate grievance',
  hearings:'Schedule hearing', complete:'Record hearing outcome', reschedule:'Reschedule hearing', cancel:'Cancel hearing',
  resolve:'Resolve grievance', reject:'Reject grievance', 'documents/link':'Link application document',
};
const confirmActions=['resolve','reject','close','reopen','escalate','cancel'];
const requiredRemarks=['request-information','reopen','assign','reassign','escalate','cancel','reschedule','complete'];

function ActionForm({ action, draft, setDraft, hearing, officers, caseDocuments, citizen, busy, onSubmit, onCancel }) {
  const change=(key) => ({ value:draft[key] || '', onChange:(event) => setDraft({ ...draft,[key]:event.target.value }) });
  const isHearing=['hearings','reschedule'].includes(action);
  const assignment=['assign','reassign','escalate'].includes(action);
  const decision=['resolve','reject'].includes(action);
  return <form className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3 text-sm" onSubmit={onSubmit}
    aria-label={labels[action]}>
    <h3 className="font-semibold text-navy">{action === 'responses' && citizen ? 'Provide clarification' : labels[action]}</h3>
    {action === 'responses' && <>
      <label className="block">Response<textarea className="input-gov block w-full" required maxLength={3000} {...change('text')} /></label>
      {!citizen && <label className="flex gap-2"><input type="checkbox" checked={!!draft.internal}
        onChange={(event) => setDraft({ ...draft, internal:event.target.checked })} />Internal note</label>}
    </>}
    {assignment && <>
      <label className="block">Officer<select className="input-gov block w-full" required {...change('officerId')}>
        <option value="">Select an officer</option>
        {officers.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.role} · {person.jurisdiction || 'Unspecified'}</option>)}
      </select></label>
      <label className="block">Priority<select className="input-gov block w-full" {...change('priority')}>
        <option value="">Current priority</option>
        {['LOW','MEDIUM','HIGH','CRITICAL'].map((item) => <option key={item} value={item}>{statusText(item)}</option>)}
      </select></label>
    </>}
    {isHearing && <div className="grid gap-3 sm:grid-cols-2">
      <label>Hearing date (India)<input className="input-gov block w-full" type="date" min={indiaToday()} required {...change('date')} /></label>
      <label>Hearing time (IST)<input className="input-gov block w-full" type="time" required {...change('time')} /></label>
      <label className="sm:col-span-2">Hearing location<input className="input-gov block w-full" maxLength={180} required {...change('location')} /></label>
      <label className="sm:col-span-2">Hearing purpose<textarea className="input-gov block w-full" maxLength={1200} required {...change('purpose')} /></label>
    </div>}
    {action === 'complete' && <label className="block">Hearing findings and outcome
      <textarea className="input-gov block w-full" required maxLength={2500} {...change('outcome')} />
    </label>}
    {decision && <>
      {action === 'resolve' && <label className="block">Outcome<select className="input-gov block w-full" required {...change('outcome')}>
        <option value="">Select an outcome</option>{OUTCOMES.map((item) => <option key={item} value={item}>{statusText(item)}</option>)}
      </select></label>}
      <label className="block">Investigation findings<textarea className="input-gov block w-full" required maxLength={3500} {...change('findings')} /></label>
      <label className="block">Reasoned decision<textarea className="input-gov block w-full" required maxLength={2500} {...change('decision')} /></label>
      <label className="block">Proposed corrective action<textarea className="input-gov block w-full" maxLength={1800} {...change('correctiveAction')} /></label>
    </>}
    {action === 'documents/link' && <label className="block">Application document<select className="input-gov block w-full" required {...change('documentVersionId')}>
      <option value="">Select a document</option>
      {caseDocuments.filter((doc) => doc.currentVersion).map((doc) => <option key={doc.id} value={doc.currentVersion.id}>{doc.title}</option>)}
    </select></label>}
    {reasons[action] && <label className="block">{reasons[action]}
      <textarea className="input-gov block w-full" required={requiredRemarks.includes(action)} maxLength={1800} {...change('remarks')} />
    </label>}
    {hearing && <p className="text-slate-600">{hearing.reference}</p>}
    <div className="flex gap-3">
      <button className="btn-gov-primary" disabled={busy}>{confirmActions.includes(action) ? 'Review and confirm' : 'Save action'}</button>
      <button type="button" className="underline" disabled={busy} onClick={onCancel}>Cancel</button>
    </div>
  </form>;
}

export default function GrievanceDetail() {
  const { reference } = useParams();
  const actor=readDemoUser();
  const officer=GRIEVANCE_OFFICER_ROLES.includes(actor.role);
  const [bundle,setBundle]=useState(null);
  const [officers,setOfficers]=useState([]);
  const [caseDocuments,setCaseDocuments]=useState([]);
  const [revision,setRevision]=useState(0);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [action,setAction]=useState(null);
  const [draft,setDraft]=useState({});
  const [hearing,setHearing]=useState(null);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [upload,setUpload]=useState(null);
  const record=bundle?.details.grievance;
  const citizen=actor.id === record?.complainant_id;
  const canRead=actor.source === 'backend' && (officer || actor.role === 'citizen');

  useEffect(() => {
    if (!canRead) return undefined;
    const controller=new AbortController();
    const related=['documents','hearings','responses',...(officer ? ['history','escalations'] : [])];
    Promise.all([getGrievance(reference,controller.signal),...related.map((key) => grievanceRelated(reference,key,controller.signal))])
      .then(([details,evidence,hearings,responses,history=[],escalations=[]]) => {
        if (!controller.signal.aborted) setBundle({ details,evidence,hearings,responses,history,escalations });
      }).catch((failure) => { if (!controller.signal.aborted) setError(grievanceError(failure)); });
    return () => controller.abort();
  },[reference,canRead,officer,revision]);

  useEffect(() => {
    if (!officer || !record?.application_id) return undefined;
    const controller=new AbortController();
    Promise.all([grievanceOfficers(controller.signal),getDocuments(record.application_id,controller.signal)])
      .then(([people,docs]) => { if (!controller.signal.aborted) { setOfficers(people); setCaseDocuments(docs); } })
      .catch((failure) => { if (!controller.signal.aborted) setError(grievanceError(failure)); });
    return () => controller.abort();
  },[officer,record?.application_id]);

  function openAction(next,item=null) {
    setError(''); setNotice(''); setConfirm(false); setAction(next); setHearing(item);
    setDraft(next === 'reschedule' ? { date:item.scheduled_date,time:item.scheduled_time.slice(0,5),location:item.location,purpose:item.purpose } : {});
  }

  async function run(event) {
    event?.preventDefault();
    if (busy) return;
    if (confirmActions.includes(action) && !confirm) { setConfirm(true); return; }
    setBusy(true); setError(''); setNotice('');
    const payload={ version:record.version, ...draft };
    if (draft.officerId) payload.officerId=Number(draft.officerId);
    if (draft.documentVersionId) payload.documentVersionId=Number(draft.documentVersionId);
    if (action === 'reject') payload.outcome='REJECTED';
    if (!payload.priority) delete payload.priority;
    try {
      const updated=hearing ? await hearingAction(hearing.id,action,payload)
        : await grievanceAction(reference,action,payload);
      setBundle((previous) => ({ ...previous, details:{ ...previous.details, grievance:updated } }));
      openAction(null);
      setNotice('Action saved.');
      setRevision((value) => value+1);
    } catch (failure) {
      setError(grievanceError(failure));
      if (failure.response?.status === 409) setRevision((value) => value+1);
    } finally { setBusy(false); setConfirm(false); }
  }

  async function uploadEvidence(event) {
    event.preventDefault();
    if (busy || !upload) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const updated=await uploadGrievanceFile(reference,record.version,upload);
      setBundle((previous) => ({ ...previous, details:{ ...previous.details, grievance:updated } }));
      setUpload(null); setNotice('Evidence uploaded.'); setRevision((value) => value+1);
    } catch (failure) {
      setError(grievanceError(failure));
      if (failure.response?.status === 409) setRevision((value) => value+1);
    } finally { setBusy(false); }
  }

  const back=officer ? '/grievances' : '/dashboard/citizen';
  const track=`/grievances/track?reference=${encodeURIComponent(reference)}`;
  if (!canRead || (record && !officer && !citizen)) return <div className="p-6">
    <p>Use your selected demonstration identity to see the grievance details.</p>
    <Link className="underline" to={track}>Track public status</Link>
  </div>;
  if (!record) return <p role={error ? 'alert' : 'status'} className="p-6">{error || 'Loading grievance…'}</p>;
  const isOpen=!FINAL.includes(record.status);
  const manage=officer && (record.assigned_officer_id === actor.id || !record.assigned_officer_id);
  const actions=[];
  if (manage) {
    if (record.status === 'SUBMITTED') actions.push('acknowledge');
    if (['ACKNOWLEDGED','ASSIGNED','REOPENED'].includes(record.status) && record.assigned_officer_id) actions.push('start-review');
    if (record.status === 'UNDER_REVIEW') actions.push('request-information');
    if (['UNDER_REVIEW','HEARING_COMPLETED'].includes(record.status)) actions.push('hearings','resolve','reject');
    if (isOpen) actions.push('responses',record.assigned_officer_id ? 'reassign' : 'assign','documents/link');
    if (record.deadline_status === 'OVERDUE') actions.push('escalate');
    if (['RESOLVED','REJECTED'].includes(record.status)) actions.push('close');
  }
  if (citizen && record.status === 'INFORMATION_REQUIRED') actions.push('responses');
  if ((manage || citizen) && !isOpen) actions.push('reopen');

  return <div className="min-h-[80vh] bg-slate-50">
    <PageHeader title={record.title} subtitle={`${record.reference} · DHARA demonstration grievance`}
      breadcrumbs={[{ label:officer ? 'Grievance work queue' : 'My grievances',to:back },{ label:record.reference }]}
      right={<Link className="btn-gov-saffron" to={track}>Track public status</Link>} />
    <div className="mx-auto max-w-5xl p-5 space-y-4">
      <section className="card-gov p-5 space-y-3">
        <div className="flex flex-wrap gap-2 items-center">
          <GrievanceStatus status={record.status} deadline={record.deadline_status} />
          <span className="text-sm">{record.category} · {statusText(record.grievance_type)} · {statusText(record.priority)} priority</span>
        </div>
        <p className="text-sm"><Link className="underline text-navy" to={`/track/${record.case_number}`}>{record.case_number}</Link> · {record.project_name}</p>
        <p className="text-sm">Assigned officer: {record.assigned_officer || 'Unassigned'}</p>
        {record.parcel_id && <p className="text-sm">
          Khasra {record.khasra_number} · {record.ulpin} · {record.village_name} · {record.affected_area_m2} m² affected{' '}
          <Link className="underline text-navy" to={`/map?case=${encodeURIComponent(record.case_number)}&parcel=${record.parcel_id}`}>View Land Parcel</Link>
        </p>}
        {record.notice_reference && <p className="text-sm">Notice {record.notice_reference} · Version {record.notice_version}
          {record.objection_deadline && <> · Objection deadline {record.objection_deadline}</>}
          {record.notice_status && <> · {statusText(record.notice_status)}</>}</p>}
        {(record.notice_review_required || record.late_objection) && <p className="rounded bg-amber-50 p-2 text-sm text-amber-900">
          {record.late_objection && 'Late objection retained for officer review. '}
          {record.notice_review_required && 'The referenced notice was withdrawn or superseded. Review the historical version.'}
        </p>}
        <p className="whitespace-pre-line text-sm">{record.description}</p>
        <p className="text-sm"><strong>Requested resolution</strong> {record.requested_resolution}</p>
        <dl className="grid gap-2 text-xs sm:grid-cols-3">
          {[
            ['Acknowledgement due',record.acknowledgement_due_at],['Initial response due',record.response_due_at],['Resolution target',record.resolution_due_at],
          ].map(([label,value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd>{dateTime(value)}</dd></div>)}
        </dl>
      </section>

      <section className="card-gov p-5 space-y-3" aria-label="Supporting evidence">
        <h2 className="font-semibold text-navy">Supporting evidence</h2>
        {!bundle.evidence.length && <p className="text-sm">No supporting evidence is linked.</p>}
        {bundle.evidence.map((file) => <div key={file.id} className="flex flex-wrap gap-4 text-sm">
          <span>{file.filename}</span>
          <a className="underline text-navy" target="_blank" rel="noreferrer" href={grievanceEvidenceUrl(reference,file.id,'preview')}>Preview evidence</a>
          <a className="underline text-navy" href={grievanceEvidenceUrl(reference,file.id,'download')}>Download evidence</a>
        </div>)}
        {isOpen && (manage || citizen) && <form className="flex flex-wrap items-end gap-2 text-sm" onSubmit={uploadEvidence}>
          <label>Add evidence<input className="block" key={record.version} type="file" accept=".pdf,.png,.jpg,.jpeg"
            onChange={(event) => setUpload(event.target.files?.[0])} /></label>
          <button className="underline text-navy disabled:opacity-50" disabled={busy || !upload}>Upload evidence</button>
        </form>}
      </section>

      <section className="card-gov p-5 space-y-3" aria-label="Grievance actions">
        <h2 className="font-semibold text-navy">Hearing schedule and outcomes</h2>
        {!bundle.hearings.length && <p className="text-sm">No hearing is recorded.</p>}
        {bundle.hearings.map((item) => <article key={item.id} className="rounded border border-slate-200 p-3 space-y-2 text-sm">
          <h3 className="font-semibold">{item.reference} · {statusText(item.status)}</h3>
          <p>{item.scheduled_date} at {item.scheduled_time.slice(0,5)} IST · {item.location} · {item.officer}</p>
          <p>{item.purpose}</p>{item.outcome && <p><strong>Outcome</strong> {item.outcome}</p>}{item.remarks && <p>{item.remarks}</p>}
          {manage && item.status === 'SCHEDULED' && <div className="flex gap-4 text-navy">
            <button className="underline" disabled={busy} onClick={() => openAction('reschedule',item)}>Reschedule hearing</button>
            <button className="underline" disabled={busy || item.scheduled_date > indiaToday()} onClick={() => openAction('complete',item)}>Record hearing outcome</button>
            <button className="underline" disabled={busy} onClick={() => openAction('cancel',item)}>Cancel hearing</button>
          </div>}
        </article>)}
        {!!actions.length && <div className="flex flex-wrap gap-4 text-sm text-navy">
          {actions.map((key) => <button className="underline" key={key} disabled={busy} onClick={() => openAction(key)}>
            {key === 'responses' && citizen ? 'Provide clarification' : labels[key]}
          </button>)}
        </div>}
        {action && !confirm && <ActionForm action={action} draft={draft} setDraft={setDraft} hearing={hearing}
          officers={officers.filter((person) => person.id !== record.assigned_officer_id)} caseDocuments={caseDocuments}
          citizen={citizen} busy={busy} onSubmit={run} onCancel={() => openAction(null)} />}
        {confirm && <div className="rounded border p-3 bg-amber-50 space-y-2" role="dialog" aria-label="Confirm grievance action">
          <p>Confirm: {labels[action]}</p>
          <div className="flex gap-3"><button className="btn-gov-primary" disabled={busy} onClick={run}>Confirm action</button>
            <button className="underline" disabled={busy} onClick={() => setConfirm(false)}>Back</button></div>
        </div>}
        {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>

      <section className="card-gov p-5 space-y-3">
        <h2 className="font-semibold text-navy">Responses and decisions</h2>
        {!bundle.responses.length && <p className="text-sm">No responses recorded.</p>}
        {bundle.responses.map((item) => <div key={item.id} className="rounded bg-slate-50 p-3 text-sm">
          <p className="font-semibold">{statusText(item.response_type)} · {item.actor}{item.visibility === 'INTERNAL' && ' · Internal'}</p>
          <p className="whitespace-pre-line">{item.response_text}</p>
        </div>)}
        {bundle.details.resolutions.map((decision) => <div key={decision.review_cycle} className="rounded border p-3 text-sm space-y-1">
          <h3 className="font-semibold">Review {decision.review_cycle} · {statusText(decision.outcome)}</h3>
          <p>{decision.officer} · {dateTime(decision.resolved_at)}</p><p>{decision.findings}</p><p>{decision.decision}</p>
          {decision.corrective_action && <p>Proposed follow-up: {decision.corrective_action}</p>}
        </div>)}
      </section>

      {officer && <section className="card-gov p-5 space-y-3 text-sm">
        <h2 className="font-semibold text-navy">Officer activity history</h2>
        {bundle.history.map((item) => <p key={item.id}>{statusText(item.action)} · {item.actor} · {dateTime(item.created_at)}{item.remarks && <> · {item.remarks}</>}</p>)}
        {!!bundle.details.assignments.length && <details><summary>Assignment history</summary>
          {bundle.details.assignments.map((item,index) => <p key={index}>{item.previous_officer || 'Unassigned'} → {item.officer} · {item.reason}</p>)}</details>}
        {!!bundle.escalations.length && <details><summary>Escalation history</summary>
          {bundle.escalations.map((item) => <p key={item.id}>{item.escalated_to} · {item.reason}</p>)}</details>}
      </section>}
    </div>
  </div>;
}
