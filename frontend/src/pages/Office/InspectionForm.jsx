import { useState } from 'react';
import { useCases } from '../../services/useCases';
import { caseAction } from '../../services/applicationService';
import { saveFiles } from '../../services/attachments';
import { isOpen } from '../../services/workflow';
import { useLanguage } from '../../components/i18n/LanguageProvider';

export default function InspectionForm() {
  const cases = useCases().filter(isOpen);
  const { t } = useLanguage();
  const [id,setId] = useState('');
  const [coords,setCoords] = useState({lat:'',lng:''});
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const app = cases.find(a=>a.id===id);
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const picture = data.get('photo');
    if (!picture?.size || !picture.type.startsWith('image/')) { setMessage(t('work.photo')); return; }
    setBusy(true);
    try {
      const [photo] = await saveFiles([picture]);
      const result = await caseAction(id,'field-submit',{photo, lat:Number(coords.lat), lng:Number(coords.lng), khasra:data.get('parcel'), type:data.get('kind'), note:data.get('note')});
      if (!result.ok) throw Error(result.reason);
      form.reset(); setCoords({lat:'',lng:''}); setId(''); setMessage(t('fieldWorks.toast.submitted'));
    } catch(err) { setMessage(err.message); } finally { setBusy(false); }
  }
  function locate() {
    if (!navigator.geolocation) { setMessage(t('work.coords')); return; }
    navigator.geolocation.getCurrentPosition(p => setCoords({lat:String(p.coords.latitude),lng:String(p.coords.longitude)}),
      () => setMessage(t('work.coords')), {enableHighAccuracy:true, timeout:10000});
  }
  return <form onSubmit={submit} className="card-gov p-5 grid gap-3">
    <h2 className="font-bold">{t('fieldWorks.newRecord')}</h2>
    <label>{t('work.case')}<select required value={id} onChange={e=>setId(e.target.value)} className="block border p-2 w-full"><option value="">—</option>{cases.map(a=><option key={a.id} value={a.id}>{a.projectName}</option>)}</select></label>
    <label>{t('caseDetail.land.khasra')}<input key={id} required name="parcel" defaultValue={app?.khasraNo || ''} className="block border p-2" /></label>
    <label>{t('work.inspectionType')}<select name="kind" className="block border p-2">{['Survey','Measurement','Verification','Possession','R&R Survey'].map(k=><option key={k}>{k}</option>)}</select></label>
    <label>{t('work.note')}<textarea className="block border p-2 w-full" required name="note" /></label>
    <label>{t('work.photo')}<input className="block" type="file" name="photo" accept="image/*" required capture="environment" /></label>
    <div className="flex flex-wrap gap-3">{['lat','lng'].map(key=><label key={key}>{t('work.'+key)}<input className="block border p-2 w-36" type="number" step="any" min={key==='lat'?-90:-180} max={key==='lat'?90:180} required value={coords[key]} onChange={e=>setCoords({...coords,[key]:e.target.value})} /></label>)}</div>
    <div className="flex gap-3"><button type="button" className="text-navy underline" onClick={locate}>{t('work.locate')}</button><button disabled={busy} className="btn-gov-primary">{t('work.save')}</button></div>
    <p role="status">{message}</p>
  </form>;
}
