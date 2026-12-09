import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { caseAction } from '../../services/applicationService';
import { useCases } from '../../services/useCases';
import { canConfirmGate, canReply, currentUser, isOpen, officeLabels, ownsStage, stageRoles } from '../../services/workflow';
import { saveFiles, downloadFile } from '../../services/attachments';
import { ROLE_DASHBOARD } from '../../mock/users';
import { useLanguage } from '../../components/i18n/LanguageProvider';
import PageHeader from '../../components/ui/PageHeader';
import ActivityLog from '../../components/ui/ActivityLog';
import ComplianceGates from '../../components/ui/ComplianceGates';

export default function CaseDetail() {
  const { id } = useParams();
  const app = useCases().find(a => a.id === id);
  const user = currentUser();
  const { t } = useLanguage();
  const [action, setAction] = useState('');
  const [note, setNote] = useState('');
  const [due, setDue] = useState('');
  const [assignee, setAssignee] = useState('district');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!app) return <p className="p-6">{t('work.outside')}</p>;
  const owner = ownsStage(user, app);
  const canDecide = owner && !app.query;
  async function apply(type, extra = {}) {
    setBusy(true); setError('');
    try {
      const documents = type === 'reply' ? await saveFiles(files) : [];
      const res = await caseAction(id, type, {stage:app.stageIndex, note, due, assignee, files:documents, ...extra});
      if (!res.ok) {
        const reason = {s19_2:'work.declarationGate', s38:'work.possessionCheck', s41_3:'work.consultationGate', rr_pending:'work.rrPending', rr_scheme_pending:'work.schemePending', deposit_pending:'work.depositPending'}[res.reason];
        setError(t(reason || 'work.blocked'));
        return;
      }
      setAction(''); setNote(''); setFiles([]);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  const actionButton = (type, label) => <button className="btn-gov-primary" disabled={busy} onClick={() => { setAction(type); setError(''); setNote(''); }}>{t(label)}</button>;
  return <div>
    <PageHeader title={app.projectName} subtitle={app.district + ', ' + app.state + ' · ' + app.id}
      breadcrumbs={[{label:t('nav.dashboard'),to:ROLE_DASHBOARD[user.role]}, {label:t('work.case')}]} />
    <main className="max-w-6xl mx-auto p-5 grid md:grid-cols-3 gap-5 items-start">
      <div className="md:col-span-2 space-y-5">
        <section className="card-gov p-5 space-y-3">
          <h2 className="font-bold">{t('caseDetail.landDetails')}</h2>
          <p>{app.village} · {t('caseDetail.land.khasra')} {app.khasraNo} · {app.landAreaAcres} ac</p>
          <p>{app.lrbOrg} → {app.piaOrg}</p>
          <p>{t('work.stage')} · {t('track.stage.' + (app.stageIndex + 1))} · {officeLabels[stageRoles[app.stageIndex]]}</p>
          {app.closedAt && <strong>{t('common.completed')} · {new Date(app.closedAt).toLocaleDateString()}</strong>}
          {app.currentStage === 'rejected' && <p>{t('work.rejected')} · {app.rejectionReason}</p>}
          {app.query && <p className="rounded bg-amber-50 p-3">{t('work.query')} · {app.query.note}</p>}
          {app.interventions.map(item => <div key={item.id || item.at} className="rounded border border-slate-200 p-3 text-sm">
            <p>{item.by} → {officeLabels[item.assignee]} · {item.due} · {item.note}</p>
            {item.completedAt ? <p className="text-green">{t('common.completed')} · {item.completedBy}</p>
              : isOpen(app) && user.role === item.assignee && <button disabled={busy} className="text-navy underline" onClick={() => apply('complete-intervention', {id:item.id || item.at})}>{t('work.completeInstruction')}</button>}
          </div>)}
          <div className="flex flex-wrap gap-4 text-navy underline">
            <Link to={'/track/' + id}>{t('nav.track')}</Link><Link to={'/track/' + id + '/compensation'}>{t('caseDetail.compensation')}</Link>
            <Link to={'/grievances/' + id}>{t('track.detail.grievances')}</Link>
            {['lao','district'].includes(user.role) && <Link to="/field">{t('footer.fieldVerification')}</Link>}
            {user.role === 'rr' && <Link to="/dashboard/rr">{t('rrDashboard.title')}</Link>}
          </div>
        </section>
        <section className="card-gov p-5">
          <h2 className="font-bold mb-3">{t('apply.steps.docs')}</h2>
          {Object.values(app.docs).flat().length === 0 && <p>{t('work.noDocs')}</p>}
          {Object.values(app.docs).flat().map(doc => <button key={doc.key} className="block text-navy underline py-1" onClick={() => downloadFile(doc).catch(e => setError(e.message))}>{doc.name}</button>)}
        </section>
        <ActivityLog entries={app.activity} />
      </div>
      <div className="space-y-5">
        <section className="card-gov p-5 space-y-3">
          <h2 className="font-bold">{t('caseDetail.actions')}</h2>
          <div className="flex flex-wrap gap-2">
            {user.role === 'lrb' && isOpen(app) && app.deposit.required > app.deposit.deposited && <button className="btn-gov-primary" disabled={busy} onClick={()=>apply('deposit')}>{t('lrbDashboard.costDeposit.btn',{amount:app.deposit.required + ' Cr'})}</button>}
            {user.role === 'district' && isOpen(app) && <label>{t('work.assign')}<select className="block border p-2" value={app.assignedOfficer.endsWith('/deputy') ? 'deputy':'primary'} disabled={busy} onChange={e=>apply('assign',{desk:e.target.value})}><option value="primary">{t('work.lead')}</option><option value="deputy">{t('work.deputy')}</option></select></label>}
            {canDecide && <button className="btn-gov-saffron" disabled={busy} onClick={() => apply('advance')}>{t(app.stageIndex === 10 ? 'work.handover' : 'caseDetail.approveAdvance')}</button>}
            {canDecide && ['lao','district'].includes(user.role) && <>{actionButton('query','caseDetail.raiseQuery')}{actionButton('reject','caseDetail.reject')}</>}
            {canReply(user, app) && actionButton('reply','work.reply')}
            {user.role === 'district' && isOpen(app) && app.scheme.collectorReview === 'pending' && <button className="btn-gov-primary" disabled={busy} onClick={() => apply('scheme-review')}>{t('work.reviewScheme')}</button>}
            {isOpen(app) && ['state','central'].includes(user.role) && actionButton('intervention','work.intervene')}
            {!canDecide && !app.query && <p className="text-slate-500 text-sm">{t('work.readOnly')}</p>}
          </div>
          {action && <form className="grid gap-2" onSubmit={e => { e.preventDefault(); apply(action); }}>
            <label>{t('work.note')}<textarea className="border rounded w-full p-2" required value={note} onChange={e => setNote(e.target.value)} /></label>
            {action === 'reply' && <label>{t('apply.steps.docs')}<input type="file" multiple onChange={e => setFiles(Array.from(e.target.files))} /></label>}
            {action === 'intervention' && <>
              <label>{t('work.owner')}<select className="block border p-2" value={assignee} onChange={e => setAssignee(e.target.value)}>{['district','lao','rr',...(user.role === 'central' ? ['state'] : [])].map(r => <option value={r} key={r}>{officeLabels[r]}</option>)}</select></label>
              <label>{t('work.due')}<input className="block border p-2" type="date" required value={due} onChange={e => setDue(e.target.value)} /></label>
            </>}
            <div className="flex gap-2"><button className="btn-gov-primary" disabled={busy}>{t('work.save')}</button><button type="button" onClick={() => setAction('')}>{t('work.cancel')}</button></div>
          </form>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
        </section>
        <ComplianceGates app={app} canSatisfy={key => canConfirmGate(user,app,key)} onSatisfy={!busy ? key => apply('gate',{key}) : undefined} />
      </div>
    </main>
  </div>;
}
