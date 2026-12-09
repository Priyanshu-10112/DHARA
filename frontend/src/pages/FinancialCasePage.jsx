import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../components/ui/PageHeader';
import { FinancialDialog, FinancialStats, FinancialTable, PdfLink, field, label, money } from '../components/financial/FinancialUi';
import { financialStats } from '../components/financial/FinancialSummary';
import { getPersistentApplication, getWorkflow, isAssignedReviewer } from '../services/applicationService';
import { casePath, financeError, financeGet, financePost } from '../services/financialService';
import { readDemoUser } from '../services/demoUserStorage';

const stages={ enquiry_valuation:'Valuations', award_compensation:'Awards', payment:'Payments', rr_implementation:'Rehabilitation' };
const approved=['APPROVED','PARTIALLY_DISBURSED','FULLY_DISBURSED'];
const paymentMethods=['DEMO_TREASURY_TRANSFER','DEMO_BANK_TRANSFER','DEMO_MANUAL_DISBURSEMENT'];
const assetTypes=['RESIDENTIAL_STRUCTURE','COMMERCIAL_STRUCTURE','AGRICULTURAL_STRUCTURE','TREES','STANDING_CROPS','IRRIGATION_INFRASTRUCTURE','WATER_WELL','OTHER_ASSET'];
const asOptions=(values) => values.map((value) => [value,label(value)]);
const remarks=(required=false) => field('remarks','Remarks','textarea',{ required });
const amount=(name='amount',text='Amount (INR)',required=true) => field(name,text,'number',{ min:'0.01',step:'0.01',required });
const qty=(name='quantity',text='Quantity',required=true) => field(name,text,'number',{ min:'0.0001',step:'0.0001',required });
const evidence=field('evidenceVersionId','Supporting document version ID','number',{ min:'1',step:'1',required:false });
const actionButton=(title,press) => <button type="button" className="underline text-sm text-navy" onClick={press}>{title}</button>;
const dateLabel=(value) => value ? new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) : '—';

function useRows(url,revision,demoActor=false) {
  const [value,setValue]=useState(null);
  const [error,setError]=useState('');
  useEffect(() => {
    if (!url) return undefined;
    const controller=new AbortController();
    setValue(null); setError('');
    financeGet(url,controller.signal,demoActor).then((result) => { if (!controller.signal.aborted) setValue(result); })
      .catch((failure) => { if (!controller.signal.aborted) setError(financeError(failure)); });
    return () => controller.abort();
  },[url,revision,demoActor]);
  return { value,error };
}

function Result({ resource, children }) {
  if (resource.error) return <p role="alert" className="text-sm text-red-700">{resource.error}</p>;
  if (resource.value==null) return <p role="status" className="text-sm">Loading financial records…</p>;
  return children(resource.value);
}

function Valuations({ data, app, manage, act, revision, base }) {
  const [active,setActive]=useState(null);
  const selected=data.valuations.find((row) => row.id===active) || data.valuations[0];
  const assets=useRows(selected ? `/valuations/${selected.id}/assets` : null,revision);
  const openReview=(row,operation) => act({ title:operation==='verify'?'Verify valuation':'Reject valuation',
    path:`/valuations/${row.id}/${operation}`, payload:{ version:row.version }, fields:[remarks(operation==='reject')] });
  const revise=(row) => act({ title:'Correct valuation',path:`${base}/valuations/calculate`,
    payload:{ replaceValuationId:row.id,version:row.version }, defaults:{ ruleId:String(row.rule_id) },
    fields:[field('ruleId','Demonstration rule','select',{ options:data.rules.map((rule) => [rule.id,`${rule.rule_code} v${rule.rule_version}`]) }),remarks(true)] });
  return <section className="card-gov p-5 space-y-4">
    <div className="flex flex-wrap justify-between gap-2">
      <h2 className="font-semibold text-navy">Land and asset valuations</h2>
      <PdfLink path={`${base}/compensation/calculation-statement`} inline>Preview calculation statement</PdfLink>
    </div>
    {manage && !selected && <button className="btn-gov-primary" onClick={() => act({
      title:'Calculate affected parcel valuations',path:`${base}/valuations/calculate`,
      fields:[field('ruleId','Demonstration rule','select',{ options:data.rules.map((rule) => [rule.id,`${rule.rule_code} v${rule.rule_version}`]) })],
    })}>Calculate valuations</button>}
    <FinancialTable headers={['Affected parcel','Land use','Area (ha)','Rate per ha','Adjusted value','Status']}
      rows={data.valuations.map((row) => ({ key:row.id,cells:[
        actionButton(`Khasra ${row.khasra_number}`,() => setActive(row.id)),label(row.land_use_type),
        row.affected_hectares,money(row.rate),money(row.adjusted_land),label(row.status),
      ] }))} />
    {selected && <article className="rounded border border-slate-200 p-4 space-y-3" aria-label="Selected parcel valuation">
      <div className="flex flex-wrap justify-between gap-2">
        <h3 className="font-semibold text-navy">Khasra {selected.khasra_number} · {selected.ulpin}</h3>
        <Link className="underline text-sm text-navy" to={`/map?case=${encodeURIComponent(app.caseNumber)}&parcel=${selected.parcel_id}`}>View affected parcel</Link>
      </div>
      <FinancialStats values={[
        ['Acquisition',label(selected.acquisition_type)],['Recorded parcel area',`${selected.recorded_hectares} ha`],
        ['Spatial parcel area',`${selected.spatial_hectares} ha`],['Affected area',`${selected.affected_hectares} ha`],
        ['Demonstration rate',money(selected.rate)],['Rule',`${selected.rule_code} v${selected.rule_version}`],
        ['Base land value',money(selected.base_land)],['Adjusted land value',money(selected.adjusted_land)],
      ]} />
      <div className="flex flex-wrap gap-4">
        <PdfLink path={`/valuations/${selected.id}/report`} inline>Preview valuation report</PdfLink>
        <PdfLink path={`/valuations/${selected.id}/assets/report`} inline>Preview asset summary</PdfLink>
      </div>
      <Result resource={assets}>{(items) => <FinancialTable headers={['Asset','Quantity','Unit value','Valuation']}
        rows={items.map((asset) => ({ key:asset.id,cells:[asset.description,`${asset.quantity} ${asset.unit}`,money(asset.unit_value),money(asset.total)] }))}
        empty="No assets recorded for this parcel." />}</Result>
      {manage && <div className="flex flex-wrap gap-4">
        {selected.status === 'PENDING_REVIEW' ? <>
          {actionButton('Add asset',() => act({ title:'Record an asset valuation',path:`/valuations/${selected.id}/assets`,
            payload:{ version:selected.version }, fields:[field('assetType','Asset type','select',{ options:asOptions(assetTypes) }),
              field('description','Asset description'),qty(),field('unit','Unit'),amount('unitValue','Unit value (INR)'),evidence] }))}
          {actionButton('Verify valuation',() => openReview(selected,'verify'))}
          {actionButton('Reject valuation',() => openReview(selected,'reject'))}
        </> : actionButton('Correct valuation',() => revise(selected))}
      </div>}
    </article>}
  </section>;
}

function PaymentLedger({ beneficiary,canPay,revision,act }) {
  const payments=useRows(beneficiary ? `/compensation/beneficiaries/${beneficiary.id}/payments` : null,revision);
  if (!beneficiary) return null;
  return <section className="rounded border border-slate-200 p-4 space-y-3" aria-label="Beneficiary payment history">
    <h3 className="font-semibold text-navy">{beneficiary.owner_name} · Khasra {beneficiary.khasra_number}</h3>
    <FinancialStats values={[
      ['Allocated compensation',money(beneficiary.allocated)],['Disbursed',money(beneficiary.disbursed)],
      ['Outstanding',money(beneficiary.outstanding)],['Pending reservation',money(beneficiary.reserved)],
    ]} />
    <div className="flex flex-wrap gap-4">
      <PdfLink path={`/compensation/beneficiaries/${beneficiary.id}/statement`}>Download allocation statement</PdfLink>
      {canPay && !beneficiary.held && Number(beneficiary.outstanding)>Number(beneficiary.reserved) &&
        actionButton('Initiate simulated payment',() => act({
          title:'Initiate simulated payment',confirm:'simulated payment',path:`/compensation/beneficiaries/${beneficiary.id}/payments`,
          payload:{ idempotencyKey:crypto.randomUUID() }, defaults:{ method:'DEMO_TREASURY_TRANSFER' },
          fields:[amount(),field('method','Simulated payment method','select',{ options:asOptions(paymentMethods) })],
        }))}
      {beneficiary.held && <p className="text-sm text-amber-900">Allocation on hold · {beneficiary.hold_remarks}</p>}
    </div>
    <Result resource={payments}>{(items) => <FinancialTable headers={['Payment reference','Amount','Status','Result or action']}
      rows={items.map((payment) => ({ key:payment.id,cells:[
        payment.reference,money(payment.amount),label(payment.status),
        payment.status==='SUCCESS' ? <PdfLink path={`/compensation/payments/${payment.id}/receipt`}>Download simulated receipt</PdfLink>
          : payment.status==='PENDING' && canPay ? actionButton('Process simulated payment',() => act({
            title:'Process simulated payment',confirm:'payment result',path:`/compensation/payments/${payment.id}/process`,
            payload:{ version:payment.version },defaults:{ result:'SUCCESS' },
            fields:[field('result','Simulated outcome','select',{ options:asOptions(['SUCCESS','FAILED','CANCELLED']) }),
              field('reason','Failure or cancellation reason','textarea',{ required:false })],
          }))
            : payment.status==='FAILED' && canPay && !items.some((row) => row.retries_id===payment.id)
              ? actionButton('Retry failed payment',() => act({ title:'Retry failed simulated payment',confirm:'retry',
                path:`/compensation/payments/${payment.id}/retry`,payload:{ version:payment.version,idempotencyKey:crypto.randomUUID() },
                note:payment.failure_reason }))
              : payment.failure_reason || '—',
      ] }))} />}</Result>
  </section>;
}

function Awards({ data,manage,stage,actor,act,revision,base,paymentView }) {
  const [awardId,setAwardId]=useState(null);
  const [beneficiaryId,setBeneficiaryId]=useState(null);
  const citizen=actor.role==='citizen';
  const award=data.awards.find((item) => item.id===awardId) ||
    (paymentView ? data.awards.find((item) => approved.includes(item.status)) : data.awards[0]);
  const detail=useRows(award ? `/awards/${award.id}` : null,revision);
  const allocations=useRows(citizen ? '/compensation/beneficiaries/my' :
    award && manage ? `/awards/${award.id}/beneficiaries` : null,revision,citizen);
  const rows=(allocations.value || []).filter((record) => record.award_id===award?.id);
  const beneficiary=rows.find((item) => item.id===beneficiaryId);
  const awardAction=(operation,title) => act({ title,path:`/awards/${award.id}/${operation}`,
    payload:{ version:award.version }, fields:[remarks(['reject','revise'].includes(operation))] });
  const canAward=manage && (stage==='award_compensation' || stage==='payment');
  const canPay=manage && stage==='payment';

  return <section className="card-gov p-5 space-y-4">
    <h2 className="font-semibold text-navy">{paymentView?'Simulated disbursement':'Compensation awards'}</h2>
    {data.awards.length>0 && <label className="text-sm">Award<select className="input-gov block" value={award?.id || ''}
      onChange={(event) => { setAwardId(Number(event.target.value)); setBeneficiaryId(null); }}>
      <option value="">Select award</option>
      {data.awards.map((item) => <option key={item.id} value={item.id}>{item.reference} · {label(item.status)}</option>)}
    </select></label>}
    {!award && <p className="text-sm">No award is available for this view.</p>}
    {canAward && stage==='award_compensation' && !data.awards.some((item) => ['DRAFT','PENDING_REVIEW',...approved].includes(item.status))
      && actionButton('Generate draft award',() => act({ title:'Generate draft award',path:`${base}/awards/generate`,fields:[remarks()] }))}
    {award && <>
      <FinancialStats values={[
        ['Award status',label(award.status)],['Rule version',`${award.rule_code} v${award.rule_version}`],['Total compensation',money(award.total)],
        ['Adjusted land',money(award.adjusted_land)],['Assets',money(award.assets)],['Solatium',money(award.solatium)],['Additional',money(award.additional)],
      ]} />
      <div className="flex flex-wrap gap-4">
        <PdfLink path={`/awards/${award.id}/preview`} inline>Preview award PDF</PdfLink>
        <PdfLink path={`/awards/${award.id}/download`}>Download award PDF</PdfLink>
        {canAward && award.status==='DRAFT' && actionButton('Submit award for review',() => awardAction('submit-review','Submit award for review'))}
        {canAward && award.status==='PENDING_REVIEW' && <>
          {actionButton('Approve award',() => awardAction('approve','Approve demonstration award'))}
          {actionButton('Reject award',() => awardAction('reject','Reject demonstration award'))}
        </>}
        {canAward && [...approved,'REJECTED'].includes(award.status) &&
          actionButton('Revise award',() => awardAction('revise','Create formal award replacement'))}
      </div>
      {!paymentView && <Result resource={detail}>{(result) => <FinancialTable
        headers={['Khasra','Adjusted land','Assets','Solatium','Additional','Calculated total']}
        rows={result.items.map((item) => ({ key:item.id,cells:[item.khasra_number,money(item.adjusted_land),money(item.assets),
          money(item.solatium),money(item.additional),money(item.total)] }))} />}</Result>}
      {(manage || citizen) && <>
        <h3 className="font-semibold text-navy">Beneficiary allocations</h3>
        {allocations.error && <p role="alert" className="text-sm text-red-700">{allocations.error}</p>}
        <FinancialTable headers={['Beneficiary','Khasra','Ownership share','Allocated amount','Outstanding','Status']}
          rows={rows.map((item) => ({ key:item.id,cells:[
            actionButton(item.owner_name,() => setBeneficiaryId(item.id)),item.khasra_number,`${item.ownership_share}%`,
            money(item.allocated),money(item.outstanding),item.held?'On hold':label(item.award_status),
          ] }))} />
        {beneficiary && <>
          {manage && actionButton(beneficiary.held?'Release allocation hold':'Place allocation on hold',() => act({
            title:beneficiary.held?'Release allocation hold':'Place allocation on hold',
            path:`/compensation/beneficiaries/${beneficiary.id}/${beneficiary.held?'release-hold':'hold'}`,
            payload:{ version:beneficiary.version },
            fields:[remarks(true),...(!beneficiary.held ? [field('grievanceId','Associated grievance ID','number',{ min:'1',required:false })] : [])],
          }))}
          <PaymentLedger beneficiary={beneficiary} canPay={canPay} revision={revision} act={act} />
        </>}
      </>}
    </>}
  </section>;
}

function Rehabilitation({ data,manage,actor,act,revision,base }) {
  const [familyId,setFamilyId]=useState(null);
  const [entitlementId,setEntitlementId]=useState(null);
  const [query,setQuery]=useState('');
  const selected=data.families.find((family) => family.id===familyId);
  const entitlements=useRows(selected?`/affected-families/${selected.id}/entitlements`:null,revision);
  const entitlement=entitlements.value?.find((item) => item.id===entitlementId);
  const deliveries=useRows(entitlement?`/rehabilitation/entitlements/${entitlement.id}/deliveries`:null,revision);

  return <section className="card-gov p-5 space-y-4">
    <div className="flex flex-wrap gap-3 justify-between"><h2 className="font-semibold text-navy">Rehabilitation and affected families</h2>
      <div className="flex flex-wrap gap-3">
        <PdfLink path={`${base}/rehabilitation/report`} inline>Preview implementation report</PdfLink>
        {manage && <Link className="underline text-sm text-navy" to={`/officer/cases/${data.app.caseNumber}#case-documents`}>Open evidence uploads</Link>}
      </div></div>
    {manage && actionButton('Register affected family',() => act({
      title:'Register a fictional affected family',path:`${base}/affected-families`, fields:[
        field('contact','Fictional household contact'),field('familySize','Family size','number',{ min:'1',step:'1' }),
        field('displacement','Affected family category','select',{ options:asOptions(['LANDOWNING','TENANT','DISPLACED','LIVELIHOOD_AFFECTED']) }),
        field('livelihoodImpact','Livelihood impact','textarea',{ maxLength:500 }),
        field('ownerId','Existing fictional landowner ID','number',{ min:'1',required:false }),
      ],
    }))}
    {(manage || actor.role==='citizen') && <>
      <label className="text-sm">Find a family<input className="input-gov block" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <FinancialTable headers={['Household','Family reference','Affected category','Size','Eligibility']}
        rows={data.families.filter((item) => `${item.contact} ${item.reference}`.toLowerCase().includes(query.toLowerCase())).map((item) => ({
          key:item.id,cells:[actionButton(item.contact,() => { setFamilyId(item.id); setEntitlementId(null); }),item.reference,
            label(item.displacement),item.family_size,label(item.eligibility)],
        }))} />
    </>}
    {selected && <article className="rounded border border-slate-200 p-4 space-y-3">
      <h3 className="font-semibold text-navy">{selected.contact} · {selected.reference}</h3>
      <p className="text-sm">{selected.livelihood_impact}</p>
      {manage && <div className="flex gap-4 flex-wrap">
        {actionButton('Assess eligibility',() => act({ title:'Assess family eligibility',path:`/affected-families/${selected.id}/assess`,
          payload:{ version:selected.version }, fields:[field('eligibility','Eligibility','select',{ options:asOptions(['ELIGIBLE','INELIGIBLE','PENDING_ASSESSMENT']) }),remarks(true)] }))}
        {actionButton('Assign benefit',() => act({ title:'Assign rehabilitation benefit',path:`/affected-families/${selected.id}/entitlements`,
          fields:[field('schemeCode','Benefit scheme','select',{ options:data.schemes.map((scheme) => [scheme.code,scheme.name]) }),
            amount('amount','Custom monetary amount (optional)',false),qty('quantity','Custom non-monetary quantity (optional)',false),remarks()] }))}
      </div>}
      <Result resource={entitlements}>{(items) => <FinancialTable headers={['Entitlement','Status','Delivered','Outstanding']}
        rows={items.map((item) => ({ key:item.id,cells:[actionButton(item.scheme_name,() => setEntitlementId(item.id)),
          label(item.status),item.benefit_type==='MONETARY'?money(item.delivered_amount):item.delivered_quantity,
          item.benefit_type==='MONETARY'?money(item.outstanding_amount):item.outstanding_quantity] }))} />}</Result>
      {entitlement && <div className="rounded bg-slate-50 p-3 space-y-3">
        <h4 className="font-semibold text-navy">{entitlement.scheme_name}</h4>
        <PdfLink path={`/rehabilitation/entitlements/${entitlement.id}/statement`}>Download entitlement statement</PdfLink>
        {manage && <div className="flex flex-wrap gap-4">
          {entitlement.status==='ELIGIBLE' && actionButton('Approve entitlement',() => act({
            title:'Approve rehabilitation entitlement',path:`/rehabilitation/entitlements/${entitlement.id}/approve`,
            payload:{ version:entitlement.version },fields:[remarks()],
          }))}
          {['ELIGIBLE','PENDING_ASSESSMENT'].includes(entitlement.status) && actionButton('Reject entitlement',() => act({
            title:'Reject rehabilitation entitlement',path:`/rehabilitation/entitlements/${entitlement.id}/reject`,
            payload:{ version:entitlement.version },fields:[remarks(true)],
          }))}
          {['APPROVED','PARTIALLY_DELIVERED'].includes(entitlement.status) && actionButton('Record benefit delivery',() => act({
            title:'Record simulated benefit delivery',confirm:'delivery',path:`/rehabilitation/entitlements/${entitlement.id}/deliveries`,
            payload:{ version:entitlement.version,idempotencyKey:crypto.randomUUID() },
            fields:[entitlement.benefit_type==='MONETARY'?amount():qty(),field('deliveredOn','Delivered on','date',{ required:false }),evidence,remarks()],
          }))}
        </div>}
        <Result resource={deliveries}>{(items) => <FinancialTable headers={['Delivery reference','Date','Amount or quantity','Officer']}
          rows={items.map((item) => ({ key:item.id,cells:[item.reference,item.delivered_on,
            item.amount!=null?money(item.amount):item.quantity,item.officer] }))} />}</Result>
      </div>}
    </article>}
  </section>;
}

export default function FinancialCasePage() {
  const { id }=useParams();
  const actor=readDemoUser();
  const [data,setData]=useState(null);
  const [tab,setTab]=useState(null);
  const [revision,setRevision]=useState(0);
  const [action,act]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [actionError,setActionError]=useState('');
  const base=casePath(id);
  const citizen=actor.role==='citizen';
  const staff=['district','state','rr','lao','central'].includes(actor.role);

  useEffect(() => {
    const controller=new AbortController();
    const get=(suffix) => financeGet(`${base}/${suffix}`,controller.signal);
    setError('');
    Promise.all([
      getPersistentApplication(id,controller.signal),getWorkflow(id,controller.signal),
      get('compensation/summary'),get('rehabilitation/summary'),get('valuations'),get('awards'),
      citizen ? financeGet(`${base}/affected-families/my`,controller.signal,true) : staff?get('affected-families'):Promise.resolve([]),
      financeGet('/compensation-rules',controller.signal),financeGet('/rehabilitation/schemes',controller.signal),
      get('compensation/grievances'),staff?get('compensation/history'):Promise.resolve([]),
    ]).then(([app,workflow,summary,rehab,valuations,awards,families,rules,schemes,grievances,history]) => {
      if (!controller.signal.aborted) setData({ app,workflow,summary,rehab,valuations,awards,families,rules,schemes,grievances,history });
    }).catch((failure) => { if (!controller.signal.aborted) setError(financeError(failure)); });
    return () => controller.abort();
  },[base,id,citizen,staff,revision]);

  async function submit(item,fields) {
    setBusy(true); setActionError('');
    try {
      await financePost(item.path,{ ...item.payload,...fields });
      act(null); setRevision((value) => value+1);
    } catch (failure) {
      setActionError(financeError(failure));
      if (failure.response?.status===409) setRevision((value) => value+1);
    } finally { setBusy(false); }
  }

  if (!data || error) return <p className="p-6" role={error?'alert':'status'}>{error || 'Loading compensation and rehabilitation…'}</p>;
  const stage=data.workflow.currentStage.code;
  const page=tab || (citizen?'Awards':stages[stage] || 'Valuations');
  const assigned=staff && isAssignedReviewer(data.workflow,actor);
  const controls={ data,app:data.app,base,actor,revision,stage,act:(item) => { setActionError(''); act(item); } };

  return <div className="min-h-[80vh] bg-slate-50">
    <PageHeader title="Compensation and Rehabilitation" subtitle={`${data.app.details?.projectName} · Demonstration records`}
      breadcrumbs={[{ label:data.app.caseNumber,to:`/track/${data.app.caseNumber}` },{ label:'Financial workspace' }]}
      right={citizen?<Link className="btn-gov-saffron" to="/compensation/my">My compensation</Link>:
        <Link className="btn-gov-saffron" to={assigned?`/officer/cases/${data.app.caseNumber}`:`/track/${data.app.caseNumber}`}>Open case workflow</Link>} />
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-4">
      <section className="card-gov p-5 space-y-3">
        <FinancialStats values={financialStats(data.summary,data.rehab)} />
        {!!data.workflow.pendingPrerequisites.length && <ul className="list-disc pl-5 text-sm text-amber-900" aria-label="Workflow prerequisites">
          {data.workflow.pendingPrerequisites.map((message) => <li key={message}>{message}</li>)}
        </ul>}
      </section>
      <nav className="flex flex-wrap gap-3" aria-label="Financial workspace tabs">
        {['Valuations','Awards','Payments','Rehabilitation','Related grievances',...(staff?['History']:[])].map((name) => (
          <button key={name} aria-pressed={page===name} className={page===name?'btn-gov-primary':'px-3 text-sm font-semibold text-navy'}
            onClick={() => { setTab(name); act(null); }}>{name}</button>
        ))}
      </nav>
      {action && <FinancialDialog key={action.path} action={action} busy={busy} error={actionError} submit={submit} cancel={() => act(null)} />}
      {page==='Valuations' && <Valuations {...controls} manage={assigned && stage==='enquiry_valuation'} />}
      {page==='Awards' && <Awards {...controls} manage={assigned} paymentView={false} />}
      {page==='Payments' && <Awards {...controls} manage={assigned && stage==='payment'} paymentView />}
      {page==='Rehabilitation' && <Rehabilitation {...controls} manage={assigned && stage==='rr_implementation'} />}
      {page==='Related grievances' && <section className="card-gov p-5">
        <h2 className="font-semibold text-navy mb-3">Compensation and rehabilitation grievances</h2>
        <FinancialTable headers={['Reference','Category','Status']} rows={data.grievances.map((item) => ({ key:item.reference,cells:[
          <Link className="underline text-navy" to={`/grievances/detail/${item.reference}`}>{item.reference}</Link>,
          label(item.category_code),label(item.status),
        ] }))} />
      </section>}
      {page==='History' && <section className="card-gov p-5">
        <h2 className="font-semibold text-navy mb-3">Financial activity history</h2>
        <FinancialTable headers={['Action','Actor','Time','Remarks']} rows={data.history.map((item) => ({ key:item.id,cells:[
          label(item.action),item.actor,dateLabel(item.created_at),item.remarks || '—',
        ] }))} />
      </section>}
    </div>
  </div>;
}
