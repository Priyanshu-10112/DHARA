import { computeEarlyWarning } from '../mock/earlyWarning';
import { isOpen } from './workflow';
export function grouped(items, key) {
  const groups = new Map();
  for (const item of items) {
    const value = key(item);
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(item);
  }
  return [...groups];
}
export function overdueCases(apps) {
  return apps.filter(isOpen).map(app => ({ app, warning: computeEarlyWarning(app) }))
    .filter(r => r.warning.status === 'overdue')
    .map(({app,warning}) => ({id:app.id, project:app.projectName, case:app.projectName,
      district:app.district, state:app.state, stage:warning.stageLabel, stageIndex:app.stageIndex, land:app.landAreaAcres + ' ac',
      days:Math.max(1,Math.ceil(warning.elapsedDays-warning.slaDays)), severity:warning.escalationLevel > 1 ? 'critical':'high'}))
    .sort((a,b) => b.days-a.days);
}
export function meanDays(rows) {
  const completed = rows.filter(a => a.closedAt);
  if (!completed.length) return null;
  return Math.round(completed.reduce((n,a) => n + (Date.parse(a.closedAt) - Date.parse(a.appliedAt)) / 86400000, 0) / completed.length);
}
export const percent = (n, total) => total ? Math.round(100*n/total) : 0;

export function filedWithin(app, from, to) {
  const day = app.appliedAt.slice(0,10);
  return (!from || day >= from) && (!to || day <= to);
}
