import axios from 'axios';
import { MOCK_APPLICATIONS } from '../mock/applications';
import { MOCK_STAGES } from '../mock/stages';
import { buildActivity, pushActivity } from '../mock/activityLog';
import { GATE_DEFS, seedCompliance, pendingGateForAdvance, depositCleared } from '../mock/complianceGates';
import { seedGrievances } from '../mock/grievances';
import { FIELD_TASKS } from '../mock/fieldWork';
import { RNR_FAMILIES, RNR_SCHEMES } from '../mock/rnr';
import { getDailyUpdates } from '../mock/dailyUpdates';
import { DEMO_ID, buildDemoProject } from '../mock/demoScenario';
import { LEGACY_CORRIDOR_ID } from '../mock/corridorId';
import { DISTRICTS } from '../mock/states';
import { USE_MOCK, API_BASE_URL } from '../config/env';
import { canConfirmGate, canReply, canViewCase, currentUser, defaultLRB, defaultPIA, isOpen, officerId, ownsStage } from './workflow';

const registryKey = 'dhara.cases.v1';
const emptyCases = [];
let cachedText;
let cachedApps;
function prepare(app, seeded = false) {
  const district = DISTRICTS.find(d => d.state === app.state && (d.name === app.district || d.code === app.districtCode));
  const possession = seeded && FIELD_TASKS.find(t => t.projectId === app.id && t.type === 'Possession' && t.status === 'verified');
  const scheme = seeded && RNR_SCHEMES.find(s => s.projectId === app.id);
  const record = { ...app, sample: seeded || app.demoAnchor === true, districtCode: district?.code || app.districtCode,
    lrbOrg: app.lrbOrg || (app.projectType === 'Highway' || app.demoAnchor ? defaultLRB : app.district + ' Development Authority'),
    piaOrg: app.piaOrg || (['Renewable','Highway'].includes(app.projectType) ? defaultPIA : app.district + ' Project Office'),
    assignedOfficer: officerId(app.state, app.district), stageEnteredAt: app.updatedAt,
    closedAt: possession?.verifiedAt || null, activity: buildActivity(app), compliance: seedCompliance(app),
    grievances: seeded ? seedGrievances().filter(g => g.appId === app.id) : [],
    fieldTasks: FIELD_TASKS.filter(t => t.projectId === app.id), dailyUpdates: seeded ? getDailyUpdates(app.id) : [],
    families: seeded ? RNR_FAMILIES.filter(f => f.projectId === app.id) : [],
    scheme: scheme || { projectId: app.id, project: app.projectName, district: app.district, familiesCovered: 0, status: 'draft', draft: 'in_progress' },
    interventions: [], committeeNotes: [], query: null, docs: app.docs || {} };
  if (!record.sample) {
    record.activity = record.activity.slice(0,1);
    for (const gate of Object.values(record.compliance)) gate.reference = null;
  }
  if (possession) record.compliance.s38 = { ...record.compliance.s38, status: 'cleared', clearedAt: possession.verifiedAt };
  return record;
}
export function getAllLiveApps() {
  if (!USE_MOCK) return emptyCases;
  const raw = localStorage.getItem(registryKey);
  if (cachedApps && raw === cachedText) return cachedApps;
  cachedApps = raw ? JSON.parse(raw, raw.includes(LEGACY_CORRIDOR_ID) ? readSavedField : undefined) : MOCK_APPLICATIONS.map(a => prepare(a, true));
  cachedText = raw;
  return cachedApps;
}
function readSavedField(key, value) {
  if (value === LEGACY_CORRIDOR_ID && ['id', 'projectId', 'appId'].includes(key)) return DEMO_ID;
  if (key === 'id' && typeof value === 'string') return value.replace(/^FV-DEMO-(0[1-3])$/, 'FV-IND-$1');
  if (key === 'email' && value === 'ramesh.patel@demo.local') return 'ramesh.patel@example.org';
  return value;
}
function save(apps) {
  const raw = JSON.stringify(apps);
  localStorage.setItem(registryKey, raw);
  cachedText = raw;
  cachedApps = apps;
  window.dispatchEvent(new Event(registryKey));
}
export function subscribeCases(listener) {
  const onStorage = e => { if (!e.key || e.key === registryKey) listener(); };
  window.addEventListener(registryKey, listener);
  window.addEventListener('storage', onStorage);
  return () => { window.removeEventListener(registryKey, listener); window.removeEventListener('storage', onStorage); };
}
function transaction(operation) {
  const execute = () => {
    const apps = structuredClone(getAllLiveApps());
    const result = operation(apps);
    if (result?.ok !== false) save(apps);
    return result;
  };
  return navigator.locks ? navigator.locks.request(registryKey, execute) : Promise.resolve(execute());
}
export function getLiveApp(id) { return getAllLiveApps().find(a => a.id === id) || null; }
// API case DTOs may omit collections when there are no items.
function apiCase(app) {
  return {
    deposit: {required:0, deposited:0}, assignedOfficer:'', docs:{}, activity:[], compliance:{},
    dailyUpdates:[], fieldTasks:[], families:[], interventions:[], committeeNotes:[], grievances:[],
    scheme:{projectId:app.id, project:app.projectName, district:app.district, status:'draft'}, ...app,
    stageEnteredAt:app.stageEnteredAt || app.updatedAt,
  };
}
export async function getPublicApplications() {
  if (USE_MOCK) return getAllLiveApps();
  const {data} = await axios.get(API_BASE_URL + '/applications');
  return data.map(apiCase);
}
async function postChange(path, payload) {
  const {data} = await axios.post(API_BASE_URL + path, payload);
  window.dispatchEvent(new Event(registryKey));
  return data;
}
export async function getMyApplications() {
  if (!USE_MOCK) return (await axios.get(API_BASE_URL + '/applications/me')).data.map(apiCase);
  return getAllLiveApps().filter(a => canViewCase(currentUser(), a));
}
export async function getApplication(id) {
  if (!USE_MOCK) return apiCase((await axios.get(API_BASE_URL + '/applications/' + encodeURIComponent(id))).data);
  return getLiveApp(id);
}
export function ensureDemoProject() {
  if (!USE_MOCK) return null;
  const existing = getLiveApp(DEMO_ID);
  if (existing) return existing;
  const demo = prepare(buildDemoProject());
  return transaction(apps => {
    const found = apps.find(a => a.id === DEMO_ID);
    if (found) return found;
    apps.unshift(demo);
    return demo;
  });
}
export async function createApplication(form) {
  if (!USE_MOCK) return postChange('/applications', form);
  const user = currentUser();
  if (!['pia','lrb'].includes(user.role)) throw Error('Select a submitting office.');
  const district = DISTRICTS.find(d => d.code === form.district && d.state === form.state);
  if (!district || !(Number(form.areaAcres) > 0) || !form.lrbOrg?.trim() || !form.piaOrg?.trim()) throw Error('Check the district, area and both organisations.');
  const now = new Date().toISOString();
  const { alignmentFile, ...fields } = form;
  if (!Number.isFinite(Number(form.areaAcres)) || !Number.isFinite(Number(form.depositRequired || 0)) || Number(form.depositRequired || 0) < 0) throw Error('Invalid area or deposit.');
  const app = prepare({ ...fields, id: 'app-' + crypto.randomUUID(), districtCode: district.code, district: district.name,
    applicantName: user.name, submittedBy: user.name, submittingRole: user.role, lrbOrg: user.role === 'lrb' ? user.org : form.lrbOrg.trim(),
    piaOrg: user.role === 'pia' ? user.org : form.piaOrg.trim(), landAreaAcres: Number(form.areaAcres),
    projectType: form.projectType[0].toUpperCase() + form.projectType.slice(1),
    stageIndex: 0, currentStage: MOCK_STAGES[0].key, appliedAt: now, updatedAt: now,
    deposit: { required: Number(form.depositRequired) || 0, deposited: 0 }, alignment: alignmentFile ? {
      filename: alignmentFile.name, size: alignmentFile.size, uploadedAt: now, geometry: alignmentFile.geometry } : null });
  return transaction(apps => { apps.unshift(app); return app; });
}
const denied = reason => ({ ok: false, reason });
export async function caseAction(id, action, input = {}) {
  if (!USE_MOCK) {
    const endpoint = action === 'gate' ? 'gates/' + encodeURIComponent(input.key) + '/satisfy' : action;
    const path = action === 'daily-update' ? '/daily-updates' : '/applications/' + encodeURIComponent(id) + '/' + endpoint;
    const result = await postChange(path,input);
    return typeof result?.ok === 'boolean' ? result : { ok:true, app:result };
  }
  return transaction(apps => {
    const app = apps.find(a => a.id === id);
    const user = currentUser();
    if (!app || !canViewCase(user, app)) return denied('outside_scope');
    if (!isOpen(app) && action !== 'grievance-response') return denied('case_closed');
    const owner = ownsStage(user, app);
    const officer = ['lao','district'].includes(user.role);
    const now = new Date().toISOString();
    const note = String(input.note || '').trim();
    let message;
    switch (action) {
      case 'advance': {
        if (!owner || app.query || input.stage !== app.stageIndex) return denied('action_unavailable');
        const gate = pendingGateForAdvance(app);
        if (gate) return denied(gate.key);
        if (app.stageIndex === 9 && (app.scheme.status !== 'approved' || app.families.some(f => f.status !== 'complete'))) return denied('rr_pending');
        if (app.stageIndex === 10) { app.closedAt = now; message = 'Possession handover acknowledged'; }
        else {
          app.stageIndex++;
          app.currentStage = MOCK_STAGES[app.stageIndex].key;
          app.stageEnteredAt = now;
          app.stageDates = { ...app.stageDates, [app.stageIndex]: now };
          message = 'Advanced to ' + MOCK_STAGES[app.stageIndex].label;
        }
        break;
      }
      case 'gate': {
        const gate = GATE_DEFS.find(g => g.key === input.key && g.stageIndex === app.stageIndex && g.applies(app));
        if (!gate || !canConfirmGate(user,app,input.key)) return denied('action_unavailable');
        if (gate.dependsOn === 'deposit' && !depositCleared(app)) return denied('deposit_pending');
        if (gate.key === 's19_2' && app.scheme.status !== 'approved') return denied('rr_scheme_pending');
        if (app.compliance[gate.key].status === 'cleared') return { ok: true, app };
        app.compliance[gate.key] = { ...app.compliance[gate.key], status: 'cleared', satisfiedBy: user.name, clearedAt: now };
        message = 'Confirmed ' + gate.title; break;
      }
      case 'deposit':
        if (user.role !== 'lrb' || !isOpen(app)) return denied('action_unavailable');
        if (depositCleared(app)) return { ok: true, app };
        app.deposit.deposited = app.deposit.required;
        message = 'Acquisition deposit recorded: ₹' + app.deposit.required + ' Cr'; break;
      case 'assign':
        if (user.role !== 'district' || !isOpen(app) || !['primary','deputy'].includes(input.desk)) return denied('action_unavailable');
        app.assignedOfficer = officerId(app.state,app.district,input.desk);
        message = 'Assigned case to ' + (input.desk === 'deputy' ? 'Deputy LAO' : 'Lead LAO') + ', ' + app.district;
        break;
      case 'query':
      case 'reject':
        if (!owner || !officer || app.query || !note || input.stage !== app.stageIndex) return denied('action_unavailable');
        if (action === 'query') app.query = { note, at: now, from: user.name };
        else { app.currentStage = 'rejected'; app.rejectionReason = note; }
        message = (action === 'query' ? 'Clarification requested: ' : 'Rejected: ') + note; break;
      case 'reply':
        if (!canReply(user, app) || !note) return denied('action_unavailable');
        app.query = null;
        if (input.files?.length) app.docs.clarifications = [...(app.docs.clarifications || []), ...input.files];
        message = 'Clarification submitted: ' + note; break;
      case 'intervention':
        if (!['central','state'].includes(user.role) || !isOpen(app) || !note || !/^\d{4}-\d{2}-\d{2}$/.test(input.due) || !['district', 'rr', 'lao', ...(user.role === 'central' ? ['state'] : [])].includes(input.assignee)) return denied('action_unavailable');
        app.interventions.push({ id: crypto.randomUUID(), note, due: input.due, assignee: input.assignee, at: now, by: user.name });
        message = 'Intervention for ' + input.assignee + ' by ' + input.due + ': ' + note; break;
      case 'complete-intervention': {
        const task = app.interventions.find(item => (item.id || item.at) === input.id);
        if (!task || task.assignee !== user.role || task.completedAt) return denied('action_unavailable');
        task.completedAt = now;
        task.completedBy = user.name;
        message = 'Completed intervention: ' + task.note;
        break;
      }
      case 'field-submit':
        if (user.role !== 'lao' || !isOpen(app) || !input.photo?.key || !input.khasra?.trim() || !Number.isFinite(input.lat) || !Number.isFinite(input.lng) || Math.abs(input.lat)>90 || Math.abs(input.lng)>180) return denied('invalid_evidence');
        app.fieldTasks.unshift({ id: crypto.randomUUID(), projectId: id, khasra: input.khasra, type: input.type || 'Verification', status: 'review', tech: 'Field report', photos: 1, photo: input.photo, lat: input.lat, lng: input.lng, notes: note, capturedAt: now });
        message = 'Field evidence submitted for parcel ' + input.khasra; break;
      case 'field-review': {
        const task = app.fieldTasks.find(t => t.id === input.id);
        if (user.role !== 'district' || !task || !['uploaded','review'].includes(task.status)) return denied('action_unavailable');
        Object.assign(task, { status: 'verified', verifiedBy: user.name, verifiedAt: now });
        message = 'Field evidence verified for parcel ' + task.khasra; break;
      }
      case 'daily-update':
        if (!officer || !isOpen(app) || !input.observation?.trim()) return denied('action_unavailable');
        app.dailyUpdates.push({ ...input, id: crypto.randomUUID(), at: now, appId: app.id, officer: user.name, role: user.role });
        message = 'Field update: ' + input.observation; break;
      case 'scheme-submit':
        if (user.role !== 'rr' || app.scheme.status !== 'draft') return denied('action_unavailable');
        Object.assign(app.scheme, {draft: 'submitted', status: 'under_review', collectorReview: 'pending'});
        message = 'R&R scheme submitted for district review'; break;
      case 'scheme-review':
        if (user.role !== 'district' || app.scheme.collectorReview !== 'pending') return denied('action_unavailable');
        app.scheme.collectorReview = 'cleared'; message = 'District review of R&R scheme cleared'; break;
      case 'scheme-return':
      case 'scheme-approve':
        if (user.role !== 'rr' || app.scheme.status !== 'under_review' || app.scheme.collectorReview !== 'cleared') return denied('action_unavailable');
        if (action === 'scheme-approve') Object.assign(app.scheme, { status:'approved', commissioner:'approved', publishedAt:now.slice(0,10) });
        else Object.assign(app.scheme, { status:'draft', draft:'in_progress', commissioner:null, collectorReview:null });
        message = action === 'scheme-approve' ? 'Commissioner approved R&R scheme' : 'Commissioner returned R&R scheme'; break;
      case 'family-add': {
        const items = [...new Set((input.items || []).map(s => s.trim()).filter(Boolean))];
        if (user.role !== 'rr' || app.scheme.status !== 'draft' || !input.name?.trim() || !items.length || !(input.size > 0)) return denied('invalid_family');
        app.families.push({id:'RNF-' + crypto.randomUUID().slice(0,8),projectId:id,name:input.name.trim(),size:Number(input.size),village:input.village || app.village,entitlements:items,delivered:[],status:'pending'});
        app.scheme.familiesCovered = app.families.length;
        message = 'Family added to the R&R register'; break;
      }
      case 'deliver': {
        const family = app.families.find(f => f.id === input.familyId);
        if (user.role !== 'rr' || app.scheme.status !== 'approved' || !family?.entitlements.includes(input.item) || family.delivered.includes(input.item)) return denied('action_unavailable');
        family.delivered.push(input.item);
        family.status = family.delivered.length === family.entitlements.length ? 'complete' : 'partial';
        message = 'Delivered ' + input.item + ' to family ' + family.id; break;
      }
      case 'committee-note':
        if (user.role !== 'rr' || !note) return denied('action_unavailable');
        app.committeeNotes.push({ note, at: now, by: user.name }); message = 'R&R committee: ' + note; break;
      case 'grievance-response': {
        const g = app.grievances.find(g => g.id === input.id);
        if (!officer || !g || !note || g.status === 'resolved') return denied('action_unavailable');
        Object.assign(g, { response: note, respondedAt: now, respondedBy: user.name, status: input.resolve ? 'resolved' : 'under_review' });
        message = 'Grievance ' + g.id + ': ' + g.status; break;
      }
      default: return denied('unknown_action');
    }
    app.updatedAt = now;
    pushActivity(app, { actor: user.name, role: user.role, action: message, publicMilestone: action === 'advance' });
    return { ok:true, app };
  });
}
export const advanceApplication = (id, stage) => caseAction(id, 'advance', {stage});
export const depositAmount = id => caseAction(id, 'deposit');
export const satisfyGate = (id, key) => caseAction(id, 'gate', {key});
export const getGrievances = id => getLiveApp(id)?.grievances || [];
export const getAllGrievances = () => getAllLiveApps().flatMap(a => a.grievances);
export async function fileGrievance(appId, form) {
  if (!USE_MOCK) return postChange('/applications/' + encodeURIComponent(appId) + '/grievances', form);
  return transaction(apps => {
    const app = apps.find(a => a.id === appId);
    if (!app || !form.subject.trim() || !form.detail.trim()) return denied('invalid_grievance');
    const g = { ...form, appId, id: 'GR-' + crypto.randomUUID(), filedAt: new Date().toISOString(),
      typeKey: form.type.includes('s.15') ? 'objection' : 'grievance', status:'filed' };
    app.grievances.unshift(g);
    pushActivity(app, { actor:'Public applicant', role:'Applicant', action:'Grievance filed: ' + g.id });
    return g;
  });
}
export const respondGrievance = (id, note, resolve, appId) => {
  const projectId = appId || getAllLiveApps().find(a => a.grievances.some(g => g.id === id))?.id;
  return caseAction(projectId, 'grievance-response', {id, note, resolve});
};
