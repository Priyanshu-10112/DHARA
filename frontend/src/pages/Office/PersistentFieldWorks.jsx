import { useEffect,useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import { FinancialDialog,FinancialStats,FinancialTable,field,label } from '../../components/financial/FinancialUi';
import { FieldTotals,metres } from '../../components/field/FieldSummary';
import { fieldCase,fieldError,fieldRead,fieldUrl,fieldWrite } from '../../services/fieldService';
import { listApplications } from '../../services/applicationService';
import { getCaseParcels } from '../../services/gisService';
import { readDemoUser } from '../../services/demoUserStorage';

const tabs=['Assigned tasks','Verification queue','Daily Progress Update','Field issues','Possession and handover'];
const issueTypes=['LAND_ACCESS_RESTRICTION','BOUNDARY_DISCREPANCY','OWNERSHIP_DISCREPANCY','MEASUREMENT_DISCREPANCY',
  'MISSING_LAND_RECORD','ENVIRONMENTAL_CONCERN','INFRASTRUCTURE_OBSTRUCTION','COMMUNITY_OBJECTION','REHABILITATION_DELAY',
  'WEATHER_DELAY','RESOURCE_SHORTAGE','OTHER'];
const options=(values) => values.map((value) => [value,label(value)]);
const priorities=options(['LOW','MEDIUM','HIGH','CRITICAL']);
const date=() => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const remarks=(required=false) => field('remarks','Remarks','textarea',{required,maxLength:2000});
const number=(name,text,step='1',min='0',required=true) => field(name,text,'number',{step,min,required});
const text=(name,title,required=true,maxLength=3000) => field(name,title,'textarea',{required,maxLength});
const control=(title,click) => <button type="button" className="text-sm underline text-navy" onClick={click}>{title}</button>;
const file=(path,title,inline=false) => <a className="text-sm underline text-navy" href={fieldUrl(path)}
  target={inline?'_blank':undefined} rel={inline?'noreferrer':undefined}>{title}</a>;
const parcelOptions=(parcels) => parcels.map((item) => [item.id,`Khasra ${item.khasra_number} · ${item.ulpin}`]);

function useData(path,revision,params) {
  const [result,setResult]=useState({ value:null,error:'' });
  useEffect(() => {
    if (!path) { setResult({ value:null,error:'' }); return undefined; }
    const controller=new AbortController();
    setResult((previous) => ({ ...previous,error:'' }));
    fieldRead(path,controller.signal,params).then((value) => {
      if (!controller.signal.aborted) setResult({ value,error:'' });
    }).catch((failure) => { if (!controller.signal.aborted) setResult({ value:null,error:fieldError(failure) }); });
    return () => controller.abort();
  },[path,revision,params]);
  return result;
}

function Result({ resource, children }) {
  if (resource.error) return <p role="alert" className="text-sm text-red-700">{resource.error}</p>;
  return resource.value==null ? <p role="status" className="text-sm">Loading field records…</p> : children(resource.value);
}

function Evidence({ path,version,revision,manage,refresh }) {
  const evidence=useData(path,revision);
  const [picked,setPicked]=useState(null);
  const [caption,setCaption]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event) {
    event.preventDefault();
    if (!picked || busy) return;
    setBusy(true); setError('');
    const body=new FormData();
    body.set('version',version); body.set('file',picked); body.set('category','FIELD_EVIDENCE'); body.set('caption',caption);
    try {
      await fieldWrite(path,body);
      setPicked(null); setCaption(''); event.target.reset(); refresh();
    } catch (failure) { setError(fieldError(failure)); }
    finally { setBusy(false); }
  }
  return <section aria-label="Field evidence" className="space-y-2">
    <h4 className="text-sm font-semibold text-navy">Supporting evidence</h4>
    <Result resource={evidence}>{(items) => items.length ? <div className="flex flex-wrap gap-3">
      {items.map((item) => <article key={item.id} className="rounded bg-slate-50 p-2 space-y-2 max-w-64 text-xs">
        {item.mime_type?.startsWith('image/') && <img src={fieldUrl(`/field-evidence/${item.id}/preview`)} alt={item.caption}
          className="h-24 w-full rounded object-contain bg-slate-100" />}
        <p>{item.caption}</p>
        <div className="flex gap-3">{file(`/field-evidence/${item.id}/preview`,'Preview evidence',true)}
          {file(`/field-evidence/${item.id}/download`,'Download evidence')}</div>
      </article>)}
    </div> : <p className="text-sm text-slate-600">No evidence is linked.</p>}</Result>
    {manage && <form onSubmit={submit} className="flex flex-wrap gap-2 items-end text-sm">
      <label>JPEG, PNG or PDF<input className="block" type="file" accept=".pdf,.jpg,.jpeg,.png" required
        onChange={(event) => setPicked(event.target.files?.[0])} /></label>
      <label>Evidence caption<input className="input-gov block" maxLength={400} required value={caption}
        onChange={(event) => setCaption(event.target.value)} /></label>
      <button className="underline text-navy disabled:opacity-50" disabled={busy || !picked}>Upload evidence</button>
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>}
  </section>;
}

function inspectionForm(task,existing) {
  return {
    title:existing?'Record inspection observation':'Create inspection draft',path:`/field-tasks/${task.id}/inspections`,
    payload:{ version:task.version,...(existing ? { replacesId:existing.id } : {}) },
    defaults:{ date:existing?.observed_on || date(), parcelId:existing?.parcel_id || '', longitude:existing?.longitude ?? '',
      latitude:existing?.latitude ?? '',source:existing?.location_source || 'MANUAL_ENTRY',
      observations:existing?.observations || '',findings:existing?.findings || '',correctiveAction:existing?.corrective_action || '' },
    fields:[field('parcelId','Affected parcel','select',{options:parcelOptions(task.parcels)}),field('date','Inspection date','date'),
      number('longitude','Longitude','any','-180'),number('latitude','Latitude','any','-90'),
      field('source','Coordinate source','select',{options:options(['MANUAL_ENTRY','DEMO_COORDINATE'])}),
      text('observations','Site observations',true,6000),text('findings','Inspection findings',false,6000),
      text('correctiveAction','Recommended corrective action',false)],
    transform:({longitude,latitude,source,...values}) => ({ ...values,location:{longitude,latitude,source} }),
  };
}

function dailyForm(task,existing) {
  const item=existing?.items?.[0];
  return {
    title:existing?'Correct daily progress draft':'Create daily progress report',path:`/field-tasks/${task.id}/daily-reports`,
    payload:{ version:task.version,...(existing ? { replacesId:existing.id } : {}) },
    defaults:{ date:existing?.observed_on || date(),parcelId:item?.parcel_id || '',progress:item?.progress ?? '',
      planned:existing?.planned || '',completed:existing?.observations || '',pending:existing?.pending || '',
      challenges:existing?.challenges || '',nextPlan:existing?.next_plan || '',measurement:item?.measurement || '' },
    fields:[field('date','Reporting date','date'),field('parcelId','Parcel progress item','select',{options:parcelOptions(task.parcels)}),
      number('progress','Reported parcel progress (0–100%)'),field('measurement','Measurement','text',{required:false,maxLength:300}),
      text('planned','Planned activities'),text('completed','Completed activities',true,6000),text('pending','Pending activities'),
      text('challenges','Challenges',false),text('nextPlan','Next-day plan')],
    transform:({ parcelId,progress,measurement,...values }) => ({ ...values,items:[{parcelId,progress,measurement}] }),
  };
}

function Submission({ row,task,actor,act,revision,refresh }) {
  const kind=row.kind==='INSPECTION'?'inspections':'daily-reports';
  const details=useData(`/${kind}/${row.id}`,revision);
  return <Result resource={details}>{(item) => {
    const own=actor.id===item.officer_id;
    const supervisor=actor.role==='district' && (actor.id===task?.supervisor_id || !task);
    const path=`/${kind}/${item.id}`;
    const action=(op,title) => act({ title,path:`${path}/${op}`,payload:{version:item.version},fields:[remarks(op==='reject')] });
    return <article className="rounded border border-slate-200 p-4 space-y-3" aria-label={kind==='inspections'?'Site inspection':'Daily progress report'}>
      <h3 className="font-semibold text-navy">{item.reference} · {label(item.status)}{!item.active && ' · Previous revision'}</h3>
      <p className="text-sm">{[item.officer,item.observed_on,item.khasra_number && `Khasra ${item.khasra_number}`,item.ulpin].filter(Boolean).join(' · ')}</p>
      {kind==='inspections' ? <div className="space-y-2 text-sm">
        <p>Latitude {item.latitude?.toFixed(6)} · Longitude {item.longitude?.toFixed(6)} · {label(item.location_source)}</p>
        <p className={item.spatial_result==='OUTSIDE'?'text-red-700':'text-slate-700'}>{item.spatial_result==='OUTSIDE'?'Outside the expected parcel':label(item.spatial_result)} · {item.distance_metres} metres</p>
        <p className="whitespace-pre-line">{item.observations}</p>
        {item.findings && <p><strong>Findings</strong> {item.findings}</p>}
        {item.corrective_action && <p><strong>Recommended action</strong> {item.corrective_action}</p>}
        <Link className="underline text-navy" to={`/map?case=${item.case_number}&field=1&inspection=${item.id}`}>View inspection on map</Link>
      </div> : <>
        <dl className="grid gap-2 sm:grid-cols-2 text-sm">
          {[['Planned',item.planned],['Completed',item.observations],['Pending',item.pending],['Challenges',item.challenges],['Next-day plan',item.next_plan]]
            .map(([name,value]) => <div key={name}><dt className="font-semibold">{name}</dt><dd>{value || '—'}</dd></div>)}
        </dl>
        <FinancialTable headers={['Khasra','Parcel progress','Measurement']} rows={(item.items || []).map((parcel) => ({
          key:parcel.parcel_id,cells:[parcel.khasra_number,`${parcel.progress}%`,parcel.measurement || '—'],
        }))} />
      </>}
      {item.remarks && <p className="text-sm"><strong>Verification remarks</strong> {item.remarks}</p>}
      <Evidence path={`${path}/evidence`} version={item.version} revision={revision} manage={own && item.active && item.status==='DRAFT'} refresh={refresh} />
      <div className="flex flex-wrap gap-4">
        {file(`${path}/download`,'Download report PDF')}
        {task && own && item.active && ['DRAFT','REJECTED'].includes(item.status) &&
          control(kind==='inspections'?'Record observation':'Correct daily report',() => act(
            kind==='inspections'?inspectionForm(task,item):dailyForm(task,item)))}
        {own && item.active && item.status==='DRAFT' && control(kind==='inspections'?'Submit inspection':'Submit daily report',() =>
          action('submit',kind==='inspections'?'Submit inspection':'Submit daily report'))}
        {supervisor && item.active && item.status==='SUBMITTED' && <>
          {control(kind==='inspections'?'Verify inspection':'Verify daily report',() =>
            action('verify',kind==='inspections'?'Verify inspection':'Verify daily report'))}
          {control('Reject submission',() => action('reject','Reject field submission'))}
        </>}
      </div>
    </article>;
  }}</Result>;
}

function TaskDetail({ id,actor,officers,act,revision,refresh }) {
  const resource=useData(id?`/field-tasks/${id}`:null,revision);
  const inspections=useData(id?`/field-tasks/${id}/inspections`:null,revision);
  const daily=useData(id?`/field-tasks/${id}/daily-reports`:null,revision);
  const assignments=useData(id?`/field-tasks/${id}/assignments`:null,revision);
  const [selection,setSelection]=useState(null);
  if (!id) return null;
  return <Result resource={resource}>{(task) => {
    const own=actor.id===task.assigned_officer_id, supervisor=actor.id===task.supervisor_id;
    const action=(op,title,required=false) => act({title,path:`/field-tasks/${id}/${op}`,payload:{version:task.version},fields:[remarks(required)]});
    const entries=[...(inspections.value || []),...(daily.value || [])];
    const shown=entries.find((item) => item.id===selection);
    return <section className="card-gov p-5 space-y-4" aria-label="Selected field task">
      <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold text-navy">{task.title}</h2>
        <Link to={`/track/${task.case_number}`} className="text-sm underline text-navy">{task.case_number}</Link></div>
      <p className="text-sm">{task.reference} · {task.type_name} · {label(task.status)} · {task.progress}% reported</p>
      <p className="text-sm">{task.description}</p>
      <p className="text-sm">{task.assigned_officer || 'Unassigned'} · Supervisor {task.supervisor} · Due {task.planned_date}{task.overdue?' · Overdue':''}</p>
      <FinancialTable headers={['Affected parcel','Synthetic ULPIN','Affected area']} rows={task.parcels.map((parcel) => ({
        key:parcel.id,cells:[<Link className="underline text-navy" to={`/map?case=${task.case_number}&parcel=${parcel.id}`}>Khasra {parcel.khasra_number}</Link>,
          parcel.ulpin,metres(parcel.affected_area_m2)],
      }))} />
      <div className="flex flex-wrap gap-4">
        {own && task.status==='ASSIGNED' && control('Start task',() => action('start','Start field task'))}
        {(own || supervisor) && task.status==='IN_PROGRESS' && <>
          {control('Record task progress',() => act({title:'Record field task progress',path:`/field-tasks/${id}/progress`,
            payload:{version:task.version},fields:[number('progress','Reported progress (0–100%)'),remarks()]}))}
          {task.progress===100 && control('Submit task',() => action('submit','Submit task for verification'))}
          {control('Put task on hold',() => action('hold','Put task on hold',true))}
        </>}
        {supervisor && task.status==='PENDING_VERIFICATION' && <>
          {control('Verify task',() => action('verify','Verify completed field task'))}
          {control('Reject task',() => action('reject','Reject field task',true))}
        </>}
        {(own || supervisor) && ['ON_HOLD','REJECTED'].includes(task.status) && control('Reopen task',() => action('reopen','Reopen field task',true))}
        {supervisor && ['CREATED','ASSIGNED','IN_PROGRESS','ON_HOLD','REJECTED'].includes(task.status) && <>
          {control(task.assigned_officer_id?'Reassign task':'Assign task',() => act({
            title:task.assigned_officer_id?'Reassign field task':'Assign field task',
            path:`/field-tasks/${id}/${task.assigned_officer_id?'reassign':'assign'}`,payload:{version:task.version},
            fields:[field('officerId','Demonstration officer','select',{options:officers.map((person) => [person.id,person.name])}),remarks(true)],
          }))}
          {control('Cancel task',() => action('cancel','Cancel field task',true))}
        </>}
        {own && ['ASSIGNED','IN_PROGRESS','ON_HOLD','PENDING_VERIFICATION'].includes(task.status) && <>
          {control('New site inspection',() => act(inspectionForm(task)))}
          {control('New daily report',() => act(dailyForm(task)))}
        </>}
      </div>
      <Evidence path={`/field-tasks/${id}/evidence`} version={task.version} revision={revision}
        manage={(own || supervisor) && !['VERIFIED','CANCELLED'].includes(task.status)} refresh={refresh} />
      <div className="grid gap-3 sm:grid-cols-2">
        {[['Site inspections',inspections],['Daily progress reports',daily]].map(([heading,rows]) => <div key={heading} className="space-y-2">
          <h3 className="font-semibold text-navy">{heading}</h3>
          <Result resource={rows}>{(items) => items.length ? items.map((row) => <p key={row.id} className="text-sm">
            {control(`${row.reference} · ${label(row.status)}`,() => setSelection(row.id))}
          </p>) : <p className="text-sm text-slate-600">No reports yet.</p>}</Result>
        </div>)}
      </div>
      {shown && <Submission key={shown.id} row={shown} task={task} actor={actor} act={act} revision={revision} refresh={refresh} />}
      <details><summary className="text-sm text-navy">Assignment history</summary>
        <Result resource={assignments}>{(items) => items.map((item) => <p key={item.id} className="text-sm">
          {item.previous_name || 'Unassigned'} → {item.officer} · {item.recorded_by} · {item.remarks}
        </p>)}</Result>
      </details>
    </section>;
  }}</Result>;
}

function DailyQueue({ ref,actor,act,revision,refresh }) {
  const [range,setRange]=useState({});
  const [draft,setDraft]=useState({});
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState(null);
  const daily=useData(ref?`${fieldCase(ref)}/daily-reports`:'/daily-reports/my',revision,range);
  const task=useData(selected?`/field-tasks/${selected.task_id}`:null,revision);
  return <section className="card-gov p-5 space-y-4">
    <h2 className="font-semibold text-navy">Daily Progress Update</h2>
    <form className="flex flex-wrap gap-3 items-end text-sm" onSubmit={(event) => {event.preventDefault();setRange({...draft});}}>
      <label>From<input className="input-gov block" type="date" onChange={(event) => setDraft({...draft,from:event.target.value || undefined})} /></label>
      <label>Through<input className="input-gov block" type="date" onChange={(event) => setDraft({...draft,to:event.target.value || undefined})} /></label>
      <label>Report or officer<input className="input-gov block" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <button className="btn-gov-primary">Filter reports</button>
    </form>
    <Result resource={daily}>{(rows) => <FinancialTable headers={['Report','Case','Officer','Reporting date','Status']}
      rows={rows.filter((row) => `${row.reference} ${row.officer}`.toLowerCase().includes(query.toLowerCase())).map((row) => ({
        key:row.id,cells:[control(row.reference,() => setSelected(row)),row.case_number,row.officer,row.observed_on,label(row.status)],
      }))} />}</Result>
    {selected && <Submission key={selected.id} row={selected} task={task.value} actor={actor} act={act} revision={revision} refresh={refresh} />}
  </section>;
}

function Issues({ ref,actor,act,revision,refresh,officers,parcels,tasks }) {
  const [id,setId]=useState(null);
  const issues=useData(ref?`${fieldCase(ref)}/field-issues`:'/field-issues/overdue',revision);
  const details=useData(id?`/field-issues/${id}`:null,revision);
  const manage=['lao','district','rr','pia'].includes(actor.role);
  return <section className="card-gov p-5 space-y-4">
    <div className="flex justify-between gap-2 flex-wrap"><h2 className="font-semibold text-navy">Field issues</h2>
      {ref && manage && control('Report field issue',() => act({
        title:'Report a field issue',path:`${fieldCase(ref)}/field-issues`,
        defaults:{priority:'MEDIUM',dueDate:date()},
        fields:[field('category','Issue category','select',{options:options(issueTypes)}),field('title','Issue title'),text('description','Issue description',true,4000),
          field('priority','Priority','select',{options:priorities}),field('dueDate','Target resolution date','date'),
          field('taskId','Associated task','select',{required:false,options:tasks.map((item) => [item.id,item.title])}),
          field('parcelId','Affected parcel','select',{required:false,options:parcelOptions(parcels)}),number('grievanceId','Relevant grievance ID','1','1',false)],
      }))}</div>
    <Result resource={issues}>{(rows) => <FinancialTable headers={['Issue','Case','Affected parcel','Due date','Status']}
      rows={rows.map((row) => ({key:row.id,cells:[control(row.title,() => setId(row.id)),row.case_number,row.khasra_number || '—',
        row.due_date,`${label(row.status)}${row.overdue?' · Overdue':''}`]}))} />}</Result>
    {id && <Result resource={details}>{(item) => <article className="rounded border border-slate-200 p-4 space-y-3 text-sm">
      <h3 className="font-semibold text-navy">{item.reference} · {item.title}</h3>
      <p>{item.description}</p>{item.resolution && <p><strong>Resolution</strong> {item.resolution}</p>}
      <div className="flex flex-wrap gap-4">
        {actor.role==='district' && ['OPEN','ASSIGNED','UNDER_REVIEW'].includes(item.status) && <>
          {control('Assign issue',() => act({title:'Assign field issue',path:`/field-issues/${id}/assign`,payload:{version:item.version},
            fields:[field('officerId','Demonstration officer','select',{options:officers.map((person) => [person.id,person.name])}),remarks(true)]}))}
          {control('Resolve issue',() => act({title:'Record field issue resolution',path:`/field-issues/${id}/resolve`,
            payload:{version:item.version},fields:[remarks(true)]}))}
        </>}
        {actor.role==='district' && item.status==='RESOLVED' && control('Close issue',() => act({
          title:'Close field issue',path:`/field-issues/${id}/close`,payload:{version:item.version},fields:[remarks()]}))}
        {['RESOLVED','CLOSED'].includes(item.status) && file(`/field-issues/${id}/download`,'Download issue resolution PDF')}
      </div>
      {!!item.task_id && <Evidence path={`/field-issues/${id}/evidence`} version={item.version} revision={revision}
        manage={manage && item.status!=='CLOSED'} refresh={refresh} />}
    </article>}</Result>}
  </section>;
}

function PossessionPanel({ ref,actor,act,revision,officers }) {
  const base=ref?fieldCase(ref):null;
  const eligibility=useData(base?`${base}/possession/eligibility`:null,revision);
  const records=useData(base?`${base}/possession`:null,revision);
  const handovers=useData(base?`${base}/handovers`:'/handovers/my',revision);
  const evidence=useData(base?`${base}/documents`:null,revision);
  const finance=useData(base?`${base}/compensation/summary`:null,revision);
  const rehabilitation=useData(base?`${base}/rehabilitation/summary`:null,revision);
  const docs=(evidence.value||[]).filter((item) => item.currentVersion).map((item) => [item.currentVersion.id,item.title]);
  const receivers=officers.filter((item) => item.role==='pia').map((item) => [item.id,item.name]);
  return <section className="card-gov p-5 space-y-4">
    <h2 className="font-semibold text-navy">Simulated Possession and Handover</h2>
    {base && <>
      {!!finance.value && !!rehabilitation.value && <FinancialStats values={[
        ['Outstanding simulated compensation',finance.value.outstanding],['Pending benefit deliveries',rehabilitation.value.outstanding_entitlements],
      ]} />}
      <Result resource={eligibility}>{(value) => <>
        {value.case_prerequisites.length>0 && <ul className="rounded bg-amber-50 p-4 pl-8 list-disc text-sm text-amber-900"
          aria-label="Possession prerequisites">{value.case_prerequisites.map((item) => <li key={item}>{item}</li>)}</ul>}
        <FinancialTable headers={['Parcel','Affected area','Available area','Parcel readiness','Action']} rows={value.parcels.map((parcel) => ({
          key:parcel.parcel_id,cells:[`Khasra ${parcel.khasra_number}`,metres(parcel.affected_area_m2),metres(parcel.available),
            parcel.pending.join(' ') || (parcel.eligible?'Eligible for simulation':'Case prerequisites pending'),
            parcel.eligible && ['lao','district'].includes(actor.role) ? control('Record simulated possession',() => act({
              title:'Record simulated possession',confirm:'simulated possession',path:`${base}/possession`,
              defaults:{date:date()},payload:{parcelId:parcel.parcel_id,idempotencyKey:crypto.randomUUID()},
              fields:[number('area','Area (m²)','0.0001','0.0001'),field('date','Demonstration possession date','date'),
                field('documentVersionId','Supporting evidence','select',{options:docs}),remarks()],
            })):'—'],
        }))} />
      </>}</Result>
      <Result resource={records}>{(items) => <FinancialTable headers={['Possession record','Parcel','Recorded area','Status','Actions']}
        rows={items.map((item) => ({key:item.id,cells:[item.reference,item.khasra_number,metres(item.recorded_area_m2),label(item.status),
          <div className="flex flex-col gap-2">
            {file(`/possession/${item.id}/download`,'Download possession report')}
            {actor.role==='district' && ['PENDING_VERIFICATION','ON_HOLD'].includes(item.status) && <>
              {control('Verify possession',() => act({title:'Verify simulated possession',path:`/possession/${item.id}/verify`,
                payload:{version:item.version},fields:[remarks()]}))}
              {item.status!=='ON_HOLD' && control('Hold possession',() => act({title:'Hold simulated possession',path:`/possession/${item.id}/hold`,
                payload:{version:item.version},fields:[remarks(true)]}))}
              {control('Cancel possession',() => act({title:'Cancel simulated possession',path:`/possession/${item.id}/cancel`,
                payload:{version:item.version},fields:[remarks(true)]}))}
            </>}
            {['district','lao'].includes(actor.role) && item.status==='VERIFIED' && control('Prepare handover',() => act({
              title:'Prepare simulated handover',path:`/possession/${item.id}/handover`,
              defaults:{date:date()},payload:{version:item.version,idempotencyKey:crypto.randomUUID()},
              fields:[number('area','Handover area (m²)','0.0001','0.0001'),field('date','Handover date','date'),
                field('receiverId','Receiving demonstration officer','select',{options:receivers}),
                field('documentVersionId','Supporting evidence','select',{options:docs,required:false}),remarks()],
            }))}
          </div>]}))} />}</Result>
    </>}
    <Result resource={handovers}>{(items) => <FinancialTable headers={['Handover','Receiver','Area','Status','Actions']}
      rows={items.map((item) => ({key:item.id,cells:[item.reference,item.receiver,metres(item.area_m2),label(item.status),
        <div className="flex flex-col gap-2">
          {file(`/handovers/${item.id}/download`,'Download handover report')}
          {actor.id===item.assigned_receiver && item.status==='PENDING_CONFIRMATION' && control('Confirm handover',() => act({
            title:'Confirm simulated handover',confirm:'simulated handover',path:`/handovers/${item.id}/confirm`,
            payload:{version:item.version},fields:[remarks()],
          }))}
        </div>]}))} />}</Result>
  </section>;
}

export default function PersistentFieldWorks() {
  const actor=readDemoUser();
  const [params,setParams]=useSearchParams();
  const ref=params.get('case') || '';
  const selectedTask=params.get('task');
  const [tab,setTab]=useState(tabs[0]);
  const [revision,setRevision]=useState(0);
  const [cases,setCases]=useState([]);
  const [parcels,setParcels]=useState([]);
  const [action,setAction]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState(false);
  const [query,setQuery]=useState('');
  const types=useData('/field-task-types',0);
  const officers=useData('/field-officers',0);
  const summary=useData(ref?`${fieldCase(ref)}/field-summary`:null,revision);
  const queue=useData(tab==='Verification queue'?'/field-tasks/verification-queue':ref?`${fieldCase(ref)}/field-tasks`:'/field-tasks/assigned-to-me',revision);

  useEffect(() => {
    const controller=new AbortController();
    listApplications({status:'SUBMITTED',size:100,signal:controller.signal}).then((page) => {
      if (!controller.signal.aborted) setCases(page.items);
    }).catch((failure) => { if (!controller.signal.aborted) setError(fieldError(failure)); });
    return () => controller.abort();
  },[]);
  useEffect(() => {
    setParcels([]);
    if (!ref) return undefined;
    const controller=new AbortController();
    getCaseParcels(ref,controller.signal).then((result) => {
      if (!controller.signal.aborted) setParcels(result.features.filter((item) => item.properties.acquisitionType).map(({properties:item}) => ({
        id:item.id,khasra_number:item.khasraNumber,ulpin:item.ulpin,
      })));
    }).catch((failure) => { if (!controller.signal.aborted && failure.response?.status!==404) setError(fieldError(failure)); });
    return () => controller.abort();
  },[ref]);
  const refresh=() => setRevision((value) => value+1);
  const act=(next) => { setError('');setSaved(false);setAction(next); };
  async function submit(item,values) {
    if (busy) return;
    setBusy(true);setError('');
    try {
      await fieldWrite(item.path,{...item.payload,...(item.transform?item.transform(values):values)});
      setAction(null);setSaved(true);refresh();
    } catch (failure) { setError(fieldError(failure)); if (failure.response?.status===409) refresh(); }
    finally { setBusy(false); }
  }
  return <div className="min-h-[80vh] bg-slate-50">
    <PageHeader title="Field Operations" subtitle={`${actor.name || 'DHARA'} · Demonstration field records`} />
    <div className="mx-auto max-w-6xl p-5 space-y-4">
      <section className="card-gov p-4 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="text-sm">Acquisition case<select className="input-gov block" value={ref} onChange={(event) => {
            setParams(event.target.value?{case:event.target.value}:{});setAction(null);
          }}>
            <option value="">My queue / all cases</option>
            {cases.map((item) => <option key={item.id} value={item.caseNumber}>{item.details?.projectName || item.caseNumber}</option>)}
          </select></label>
          {ref && <Link className="underline text-sm text-navy" to={`/map?case=${ref}&field=1`}>Open field map</Link>}
        </div>
        {ref && <Result resource={summary}>{(value) => <FieldTotals value={value} />}</Result>}
        {ref && <div className="flex gap-3 flex-wrap">
          {file(`${fieldCase(ref)}/field-progress/report`,'Download survey progress PDF')}
          {file(`${fieldCase(ref)}/field-progress/report?boundary=true`,'Download demarcation report PDF')}
        </div>}
      </section>
      <nav aria-label="Field workspace tabs" className="flex flex-wrap gap-2">
        {tabs.map((item) => <button key={item} className={tab===item?'btn-gov-primary':'px-2 font-semibold text-sm text-navy'}
          aria-pressed={tab===item} onClick={() => {setTab(item);setAction(null);}}>{item}</button>)}
      </nav>
      {action && <FinancialDialog key={action.path} action={action} busy={busy} error={error} submit={submit} cancel={() => setAction(null)} />}
      {saved && <p role="status" className="text-sm text-green-800">Field action saved.</p>}
      {!action && error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {['Assigned tasks','Verification queue'].includes(tab) && <>
        <section className="card-gov p-5 space-y-3">
          <h2 className="font-semibold text-navy">{ref && tab==='Assigned tasks'?'Case field tasks':tab}</h2>
          <div className="flex flex-wrap gap-3 items-end">
            <label className="text-sm">Search tasks<input className="input-gov block" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            {ref && actor.role==='district' && control('Create field task',() => act({
              title:'Create field task',path:`${fieldCase(ref)}/field-tasks`,
              defaults:{priority:'MEDIUM',plannedDate:date()},
              fields:[field('typeCode','Activity type','select',{options:(types.value||[]).map((item) => [item.code,item.name])}),
                field('title','Task title'),text('description','Description',true,4000),field('plannedDate','Planned completion','date'),
                field('priority','Priority','select',{options:priorities}),field('parcel','Affected parcel','select',{options:parcelOptions(parcels)}),
                field('officerId','Assigned officer (optional)','select',{required:false,options:(officers.value||[]).map((person) => [person.id,person.name])})],
              transform:({parcel,...body}) => ({...body,parcelIds:[parcel]}),
            }))}
          </div>
          <Result resource={queue}>{(items) => <FinancialTable headers={['Task','Case','Assigned officer','Due','Status']}
            rows={items.filter((item) => `${item.reference} ${item.title} ${item.type_name}`.toLowerCase().includes(query.toLowerCase())).map((item) => ({
              key:item.id,cells:[control(item.title,() => setParams((previous) => {
                const next=new URLSearchParams(previous);next.set('task',item.id);return next;
              })),item.case_number,item.assigned_officer || 'Unassigned',item.planned_date,
              `${label(item.status)}${item.overdue?' · Overdue':''}`],
            }))} />}</Result>
        </section>
        <TaskDetail key={selectedTask} id={selectedTask} actor={actor} officers={officers.value||[]} act={act} revision={revision} refresh={refresh} />
      </>}
      {tab==='Daily Progress Update' && <DailyQueue ref={ref} actor={actor} act={act} revision={revision} refresh={refresh} />}
      {tab==='Field issues' && <Issues ref={ref} actor={actor} act={act} revision={revision} refresh={refresh}
        officers={officers.value||[]} parcels={parcels} tasks={queue.value||[]} />}
      {tab==='Possession and handover' && <PossessionPanel ref={ref} actor={actor} act={act} revision={revision} officers={officers.value||[]} />}
    </div>
  </div>;
}
