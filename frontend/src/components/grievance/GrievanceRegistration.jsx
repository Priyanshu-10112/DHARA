import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listApplications } from '../../services/applicationService';
import { getCaseParcels } from '../../services/gisService';
import { fileGrievance, grievanceError, grievanceNotices, uploadGrievanceFile } from '../../services/grievanceService';

const empty = { applicationReference:'', categoryCode:'', type:'GENERAL_GRIEVANCE', title:'',
  description:'', requestedResolution:'', parcelId:'', noticeId:'' };

export default function GrievanceRegistration({ categories, initialCase, onCreated }) {
  const [form, setForm] = useState({ ...empty, applicationReference:initialCase || '' });
  const [cases, setCases] = useState([]);
  const [options, setOptions] = useState({ parcels:[], notices:[] });
  const [error, setError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [file, setFile] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller=new AbortController();
    listApplications({ status:'SUBMITTED', size:100, signal:controller.signal }).then((value) => {
      if (!controller.signal.aborted) setCases(value.items);
    }).catch((failure) => { if (!controller.signal.aborted) setOptionsError(grievanceError(failure)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller=new AbortController();
    setOptions({ parcels:[], notices:[] });
    setOptionsError('');
    if (!form.applicationReference) return () => controller.abort();
    Promise.all([
      getCaseParcels(form.applicationReference, controller.signal).catch((failure) => {
        if (failure.response?.status === 404) return { features:[] };
        throw failure;
      }),
      grievanceNotices(form.applicationReference, controller.signal),
    ]).then(([geometry, notices]) => {
      if (!controller.signal.aborted) setOptions({
        parcels:geometry.features.filter((item) => item.properties.acquisitionType).map((item) => item.properties),
        notices,
      });
    }).catch((failure) => { if (!controller.signal.aborted) setOptionsError(grievanceError(failure)); });
    return () => controller.abort();
  }, [form.applicationReference]);

  const formal=form.type === 'ACQUISITION_OBJECTION';
  const noticeOptions=options.notices.filter((notice) => !formal || notice.objection_deadline);
  const bind=(key) => ({ value:form[key], onChange:(event) => setForm((before) => ({ ...before, [key]:event.target.value })) });

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const entry=await fileGrievance({ ...form, parcelId:form.parcelId ? Number(form.parcelId) : null,
        noticeId:form.noticeId ? Number(form.noticeId) : null });
      setReceipt(entry);
      setForm({ ...empty, applicationReference:form.applicationReference });
      setFile(null);
      onCreated?.();
      if (file) {
        try { await uploadGrievanceFile(entry.reference, entry.version, file); }
        catch (failure) { setError(`Grievance registered. Upload the evidence from its details page. ${grievanceError(failure)}`); }
      }
    } catch (failure) { setError(grievanceError(failure)); }
    finally { setBusy(false); }
  }

  return <section className="card-gov p-5 space-y-4">
    <h2 className="font-semibold text-navy">Register a grievance or objection</h2>
    <p className="text-sm text-slate-600">Use the selected fictional citizen identity and fictional evidence only.</p>
    {receipt && <p role="status" className="rounded bg-green-50 p-3 text-sm text-green-900">
      Registration received. Reference{' '}
      <Link className="underline font-semibold" to={`/grievances/detail/${receipt.reference}`}>{receipt.reference}</Link>.
      {receipt.late_objection && ' This late objection is retained for review.'}
    </p>}
    <form className="grid gap-3 sm:grid-cols-2 text-sm" onSubmit={submit}>
      <label>Acquisition case<select className="input-gov block w-full" required value={form.applicationReference}
        onChange={(event) => setForm({ ...form, applicationReference:event.target.value, parcelId:'', noticeId:'' })}>
        <option value="">Select a case</option>
        {cases.map((item) => <option key={item.id} value={item.caseNumber}>{item.caseNumber} · {item.details?.projectName}</option>)}
      </select></label>
      <label>Category<select className="input-gov block w-full" required {...bind('categoryCode')}>
        <option value="">Select a category</option>{categories.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select></label>
      <label>Grievance type<select className="input-gov block w-full" value={form.type}
        onChange={(event) => setForm({ ...form, type:event.target.value, noticeId:'' })}>
        <option value="GENERAL_GRIEVANCE">General grievance</option>
        <option value="ACQUISITION_OBJECTION">Formal acquisition objection</option>
      </select></label>
      <label>Affected land parcel<select className="input-gov block w-full" {...bind('parcelId')}>
        <option value="">No parcel selected</option>
        {options.parcels.map((parcel) => <option key={parcel.id} value={parcel.id}>Khasra {parcel.khasraNumber} · {parcel.ulpin}</option>)}
      </select></label>
      <label className="sm:col-span-2">Published notice<select className="input-gov block w-full" required={formal} {...bind('noticeId')}>
        <option value="">{formal ? 'Select an eligible notice' : 'No notice selected'}</option>
        {noticeOptions.map((notice) => <option key={notice.id} value={notice.id}>
          {notice.title} · {notice.reference}{notice.objection_deadline && ` · Deadline ${notice.objection_deadline}`}</option>)}
      </select></label>
      {formal && !noticeOptions.length && <p className="sm:col-span-2 text-slate-600">This case has no effective published notice with an objection deadline.</p>}
      <label className="sm:col-span-2">Title<input className="input-gov block w-full" required maxLength={180} {...bind('title')} /></label>
      <label className="sm:col-span-2">Description<textarea className="input-gov block w-full" required rows={3} maxLength={6000} {...bind('description')} /></label>
      <label className="sm:col-span-2">Requested resolution<textarea className="input-gov block w-full" required rows={2} maxLength={1800} {...bind('requestedResolution')} /></label>
      <label className="sm:col-span-2">Supporting evidence (PDF, PNG or JPEG)
        <input className="block" key={receipt?.reference || 'initial'} type="file" accept=".pdf,.png,.jpg,.jpeg"
          onChange={(event) => setFile(event.target.files?.[0])} />
      </label>
      {(error || optionsError) && <p role="alert" className="sm:col-span-2 text-red-700">{error || optionsError}</p>}
      <button className="btn-gov-primary justify-self-start" disabled={busy || (formal && !noticeOptions.length)}>Submit grievance</button>
    </form>
  </section>;
}
