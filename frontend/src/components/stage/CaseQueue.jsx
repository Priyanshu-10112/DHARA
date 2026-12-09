import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageProvider';
import { useCases } from '../../services/useCases';
import { canReply, currentUser, dueDate, isOpen, officeLabels, ownsStage, stageRoles } from '../../services/workflow';

export default function CaseQueue({ all = false, cases, search = '' }) {
  const records = useCases();
  const user = currentUser();
  const { t } = useLanguage();
  const rows = (cases || records).flatMap(app => {
    const tasks = [];
    const add = (label, owner = user.role, due = dueDate(app)) => tasks.push({label, owner, due});
    if (isOpen(app)) {
      if (canReply(user,app)) add(t('work.reply'));
      if (ownsStage(user,app) && !app.query) add(t('track.stage.' + (app.stageIndex + 1)));
      if (user.role === 'rr' && app.scheme.status === 'draft') add(t('work.submitScheme'));
      if (user.role === 'rr' && app.scheme.status === 'under_review' && app.scheme.collectorReview === 'cleared') add(t('rrDashboard.comm.approveScheme'));
      if (user.role === 'district' && app.fieldTasks.some(task => ['uploaded','review'].includes(task.status))) add(t('fieldWorks.verifyRecord'));
      if (user.role === 'district' && app.scheme.collectorReview === 'pending') add(t('work.reviewScheme'));
      if (user.role === 'district' && app.stageIndex === 10 && app.compliance.s38?.status === 'pending') add(t('work.possessionCheck'));
      if (user.role === 'lrb' && app.deposit.required > app.deposit.deposited) add(t('lrbDashboard.costDeposit'));
      for (const item of app.interventions) if (!item.completedAt && item.assignee === user.role) add(item.note, item.assignee, item.due);
    }
    if (all && !tasks.length) add(app.closedAt ? t('common.completed') : app.currentStage === 'rejected' ? t('work.rejected') : app.query ? t('work.query') : t('track.stage.' + (app.stageIndex+1)),app.query ? app.submittingRole || 'lrb' : stageRoles[app.stageIndex]);
    return tasks.length && [app.projectName,app.district,app.id].some(v=>v.toLowerCase().includes(search.toLowerCase())) ? [{app,tasks}] : [];
  });
  return <section className="card-gov p-5">
    <h2 className="font-bold text-navy mb-3">{t(all ? 'work.queue' : 'work.tasks')}</h2>
    {rows.length === 0 && <p className="text-sm text-slate-500">{t('work.empty')}</p>}
    {rows.map(({app,tasks}) => <Link key={app.id} to={'/officer/cases/' + app.id} className="flex justify-between flex-wrap gap-2 border-t border-slate-100 py-3 text-sm hover:bg-slate-50">
      <div><strong>{app.projectName}</strong><p>{app.district}</p></div>
      <div className="text-right text-slate-600">{tasks.map((task,i)=><p key={i}>{task.label} · {officeLabels[task.owner]} {isOpen(app) && task.due && ' · ' + task.due}</p>)}</div>
    </Link>)}
  </section>;
}
