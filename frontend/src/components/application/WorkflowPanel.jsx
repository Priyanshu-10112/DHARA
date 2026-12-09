import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  advanceApplication, depositAmount, getWorkflow, getWorkflowHistory, isAssignedReviewer, rejectApplication, satisfyGate,
} from '../../services/applicationService';
import { useLanguage } from '../i18n/LanguageProvider';
import ActivityLog from '../ui/ActivityLog';

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export default function WorkflowPanel({ app, officer, actor, onChange, onSnapshot, revision }) {
  const { t } = useLanguage();
  const [workflow, setWorkflow] = useState(null);
  const [history, setHistory] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [verifiedGate, setVerifiedGate] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    Promise.all([getWorkflow(app.id, controller.signal), getWorkflowHistory(app.id, controller.signal)])
      .then(([snapshot, events]) => {
        if (controller.signal.aborted) return;
        setWorkflow(snapshot);
        onSnapshot(snapshot);
        setHistory(events);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      });
    return () => controller.abort();
  }, [app.id, retry, revision, onSnapshot]);

  async function run(action, payload, onSuccess) {
    if (busy) return;
    setBusy(true);
    setActionError('');
    try {
      const snapshot = await action({ ...payload, version: workflow.version });
      setWorkflow(snapshot);
      onSnapshot(snapshot);
      setRetry((current) => current + 1);
      onChange();
      onSuccess?.();
    } catch (error) {
      const problem = error.response?.data;
      setActionError([problem?.message || t('workflow.actionError'),
        ...(problem?.fieldErrors || []).map(({ field, message }) => `${field}: ${message}`)].join(' '));
      if (error.response?.status === 409) {
        setRetry((current) => current + 1);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!workflow) return <section className="card-gov p-5" role={loadError ? 'alert' : 'status'}>
    {loadError ? t('workflow.loadError') : t('common.loading')}{' '}
    {loadError && <button type="button" className="underline" onClick={() => setRetry((current) => current + 1)}>{t('login.demoRetry')}</button>}
  </section>;

  const active = workflow.status === 'ACTIVE';
  const current = workflow.stages.find((record) => record.stage.code === workflow.currentStage.code);
  const next = active && workflow.stages.find((record) => record.stage.sequenceOrder > workflow.currentStage.sequenceOrder);
  const canReview = officer && isAssignedReviewer(workflow, actor);
  const deposit = workflow.deposit;
  const canDeposit = actor.role === 'lrb' && actor.id === app.applicant.id
    && workflow.availableActions.includes('RECORD_DEPOSIT');
  const prerequisites = workflow.pendingPrerequisites;
  return (
    <>
      <section className="card-gov p-5 space-y-4">
        <div className="flex justify-between gap-3 items-start flex-wrap">
          <div>
            <h2 className="font-semibold text-navy">{t('workflow.title')}</h2>
            <p className="text-sm text-slate-600 mt-1">{workflow.currentStage.displayName} · {t(`workflow.status.${workflow.status}`)}</p>
            {active && workflow.currentStage.sequenceOrder === 0 && <p className="text-xs text-slate-500">{t('applications.awaitingReview')}</p>}
          </div>
          <span className="text-xs text-slate-500">{t('workflow.simulated')}</span>
        </div>
        {officer && <dl className="grid gap-3 rounded-lg border border-slate-200 p-3 text-sm sm:grid-cols-4">
          {[
            [t('workflow.applicationReference'), app.caseNumber],
            [t('workflow.assignedOfficer'), current?.assignedUser?.name || t('workflow.teamQueue')],
            [t('workflow.responsibility'), workflow.currentStage.responsibleLabel],
            [t('workflow.nextStage'), active ? next?.stage.displayName || t('workflow.finalApproval') : '—'],
          ].map(([label, value]) => <div key={label}><dt className="text-xs text-slate-600">{label}</dt><dd>{value}</dd></div>)}
        </dl>}
        {officer && active && !canReview && <p role="status" className="text-sm text-slate-600">{t('workflow.reviewHandedOver')}</p>}
        <ol className="grid md:grid-cols-2 gap-2" aria-label={t('workflow.timeline')}>
          {workflow.stages.map((record) => (
            <li key={record.stage.code} className={`rounded-lg border px-3 py-2 text-sm ${record.status === 'ACTIVE' ? 'border-navy bg-brand-50' : 'border-slate-200'}`}>
              <p className="font-semibold text-slate-800">{record.stage.sequenceOrder + 1}. {record.stage.displayName}</p>
              <p className="text-xs text-slate-600">{t(`workflow.status.${record.status}`)} · {record.assignedUser?.name || record.stage.responsibleLabel}</p>
              {record.completedBy && <p className="text-xs text-slate-500">{t('workflow.recordedBy')} {record.completedBy.name}</p>}
            </li>
          ))}
        </ol>
        {prerequisites.length > 0 && <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-semibold">{t('workflow.prerequisites')}</p>
          <ul className="list-disc ml-5">{prerequisites.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>}
        {loadError && <p role="alert" className="text-sm text-red-700">
          {t('workflow.loadError')}{' '}
          <button type="button" className="underline" onClick={() => setRetry((current) => current + 1)}>{t('login.demoRetry')}</button>
        </p>}
        {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
        {canReview && workflow.availableActions.includes('REJECT') && (
          <div className="space-y-3">
            <label className="block text-sm text-slate-700">
              {t('workflow.remarks')}
              <textarea className="input-gov w-full mt-1" value={remarks} maxLength={1000} rows={2}
                onChange={(event) => setRemarks(event.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy || loadError} className="btn-gov-primary disabled:opacity-50"
                onClick={() => run((request) => advanceApplication(app.id, request), { remarks }, () => setRemarks(''))}>
                {t(workflow.availableActions.includes('ADVANCE') ? 'workflow.advance' : 'workflow.checkAdvance')}
              </button>
              <button type="button" disabled={busy || loadError || !remarks.trim()} className="px-4 py-2 rounded-lg border border-red-200 text-sm font-semibold text-red-700 disabled:opacity-50"
                onClick={() => run((request) => rejectApplication(app.id, request), { remarks }, () => setRemarks(''))}>
                {t('workflow.reject')}
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card-gov p-5 space-y-3">
        <h2 className="font-semibold text-navy">{t('workflow.gates')}</h2>
        {workflow.gates.map((gate) => (
          <div key={gate.code} className="rounded-lg border border-slate-200 px-4 py-3 space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              {gate.section} {gate.displayName} · {t(`workflow.status.${gate.status}`)}
            </p>
            <p className="text-xs text-slate-600">{workflow.stages.find((entry) => entry.stage.code === gate.stageCode)?.stage.displayName}</p>
            {gate.status !== 'NOT_APPLICABLE' && <ul className="ml-5 list-disc text-xs text-slate-600">
              {gate.checklist.map((item) => <li key={item}>{item}</li>)}
            </ul>}
            {gate.clearedBy && <p className="text-xs text-slate-600">{t('workflow.recordedBy')} {gate.clearedBy.name}</p>}
            {canReview && gate.eligible && <>
              <label className="flex items-start gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={verifiedGate === gate.code} className="mt-1"
                  onChange={(event) => setVerifiedGate(event.target.checked ? gate.code : '')} />
                {t('workflow.verify')}
              </label>
              <button type="button" className="btn-gov-primary disabled:opacity-50"
                disabled={busy || loadError || verifiedGate !== gate.code}
                onClick={() => run((request) => satisfyGate(app.id, gate.code, request),
                  { demoVerified: true, remarks }, () => setVerifiedGate(''))}>
                {t('workflow.clearGate')}
              </button>
            </>}
          </div>
        ))}
      </section>

      <section className="card-gov p-5 space-y-3">
        <h2 className="font-semibold text-navy">{t('workflow.deposit')} · {t(`workflow.status.${deposit.status}`)}</h2>
        <dl className="grid sm:grid-cols-3 gap-4 text-sm">
          {[[t('workflow.required'), deposit.requiredAmount], [t('workflow.recorded'), deposit.depositedAmount],
            [t('workflow.outstanding'), deposit.outstandingAmount]].map(([label, value]) => (
            <div key={label}><dt className="text-slate-600">{label}</dt><dd>{currency.format(value)}</dd></div>
          ))}
        </dl>
        {deposit.referenceNumber && <p className="text-sm text-slate-600">{t('workflow.reference')}: {deposit.referenceNumber}</p>}
        {canReview && deposit.outstandingAmount > 0 && <p className="text-sm text-slate-600">
          {t('workflow.lrbDeposit')}{' '}
          <Link to={`/track/${app.caseNumber}`} className="text-navy underline">{t('track.list.viewProject')}</Link>
        </p>}
        {canDeposit && <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
          event.preventDefault();
          run((request) => depositAmount(app.id, request),
            { amount, referenceNumber: reference.trim() }, () => { setAmount(''); setReference(''); });
        }}>
          <label className="text-sm text-slate-700">{t('workflow.amount')}
            <input className="input-gov block mt-1" type="number" min="0.01" max={deposit.outstandingAmount}
              step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} />
          </label>
          <label className="text-sm text-slate-700">{t('workflow.reference')}
            <input className="input-gov block mt-1" required pattern="[A-Za-z0-9\-]{3,80}" placeholder="SIM-IND-001"
              value={reference} onChange={(event) => setReference(event.target.value)} />
          </label>
          <button type="submit" className="btn-gov-primary disabled:opacity-50" disabled={busy || loadError}>
            {t('workflow.recordDeposit')}
          </button>
        </form>}
      </section>

      <ActivityLog title={t('workflow.history')} entries={history.map((entry) => ({
        time: entry.createdAt,
        action: [t(`workflow.action.${entry.action}`), entry.gateCode,
          entry.depositReference && `${entry.depositReference} (${currency.format(entry.depositAmount)})`,
          entry.remarks].filter(Boolean).join(' · '),
        role: entry.actor?.name,
        stage: workflow.stages.find((record) => record.stage.code === entry.newStage)?.stage.displayName,
      }))} />
    </>
  );
}
