import { MOCK_USERS } from '../mock/users';
import { MOCK_STAGES } from '../mock/stages';

export const stageRoles = MOCK_STAGES.map(stage => stage.responsibleRole);
export const officeLabels = { lao: 'Land Acquisition Officer', district: 'District Collector', rr: 'R&R Authority', pia: 'Implementing agency', lrb: 'Land requiring body', state: 'State government', central: 'Central ministry', policy: 'Policy maker' };
export const defaultLRB = MOCK_USERS.find(u => u.role === 'lrb').org;
export const defaultPIA = MOCK_USERS.find(u => u.role === 'pia').org;

export function currentUser() {
  try {
    const user = JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
    if (user?.role === 'lao' && user.id === 'user-lao-1') return {...user,id:officerId(user.state,user.district)};
    return user || {};
  }
  catch { return {}; }
}
export function officerId(state, district, desk = 'primary') {
  return 'lao/' + state + '/' + district + (desk === 'deputy' ? '/deputy' : '');
}
export function canConfirmGate(user, app, key) {
  if (!isOpen(app) || app.query || !canViewCase(user, app)) return false;
  return key === 's38' ? user.role === 'district' && app.stageIndex === 10 : ownsStage(user, app);
}
export function canViewCase(user, app) {
  if (!app) return false;
  switch (user.role) {
    case 'central': case 'policy': return true;
    case 'state': case 'rr': return user.state === app.state;
    case 'district': return user.state === app.state && user.district === app.district;
    case 'lao': return user.state === app.state && user.district === app.district && user.id === app.assignedOfficer;
    case 'lrb': return app.lrbOrg === user.org;
    case 'pia': return app.piaOrg === user.org;
    default: return false;
  }
}
export function isOpen(app) { return !app.closedAt && app.currentStage !== 'rejected'; }
export function progressPercent(app) {
  return app.closedAt ? 100 : Math.round(100 * app.stageIndex / stageRoles.length);
}
export function readyForHandover(app) {
  return isOpen(app) && app.stageIndex === stageRoles.length - 1 && app.compliance?.s38?.status === 'cleared';
}
export function ownsStage(user, app) {
  return canViewCase(user, app) && isOpen(app) && stageRoles[app.stageIndex] === user.role;
}
export function canReply(user, app) {
  return Boolean(app.query && canViewCase(user, app) && user.role === (app.submittingRole || 'lrb'));
}
export function dueDate(app) {
  const hours = MOCK_STAGES[app.stageIndex]?.deadlineHours;
  return hours ? new Date(Date.parse(app.stageEnteredAt || app.updatedAt) + hours * 3600000).toISOString().slice(0, 10) : '';
}
export function officeUser(role, state, district, org, desk = 'primary') {
  const base = MOCK_USERS.find(u => u.role === role);
  if (role === 'lao' || role === 'district') {
    const id = role === 'lao' ? officerId(state, district, desk) : 'district/' + state + '/' + district;
    return { ...base, id, district, state, org: district + ' District Office', circle: district,
      name: role === 'lao' && desk === 'deputy' ? district + ' Deputy LAO' : district === base.district ? base.name : district + ' ' + officeLabels[role] };
  }
  if (role === 'rr' || role === 'state') return { ...base, state, org: officeLabels[role] + ' · ' + state };
  if (role === 'lrb' || role === 'pia') return { ...base, org: org || base.org };
  return base;
}
