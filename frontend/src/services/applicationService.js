import { MOCK_APPLICATIONS } from '../mock/applications';
import { STAGE_KEY_BY_INDEX } from '../mock/stages';
import { USE_APPLICATION_API, USE_MOCK } from '../config/env';
import { apiClient } from './apiClient';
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
  return (await listApplications({ mine: true })).items;
}

export async function getApplication(id) {
  if (USE_MOCK) {
    await delay();
    return _apps.find((a) => a.id === id) || null;
  }
  return getPersistentApplication(id);
}

export const PROJECT_TYPE_CODES = ['HIGHWAY', 'RAILWAY', 'IRRIGATION', 'INDUSTRIAL', 'RENEWABLE', 'URBAN'];

export async function listApplications({ mine = false, assigned = false, signal, ...params } = {}) {
  const path = assigned ? '/applications/assigned-to-me' : mine ? '/applications/my' : '/applications';
  const { data } = await apiClient.get(path, {
    params, demoActor: mine || assigned, signal,
  });
  return data.data;
}

export async function getPersistentApplication(id, signal) {
  const { data } = await apiClient.get(`/applications/${encodeURIComponent(id)}`, { signal });
  return data.data;
}

export async function getApplicationHistory(id, signal) {
  const { data } = await apiClient.get(`/applications/${encodeURIComponent(id)}/history`, { signal });
  return data.data;
}

export async function getApplicationJurisdictions(signal) {
  const { data } = await apiClient.get('/jurisdictions', { signal });
  return data.data;
}

function applicationRequest(form) {
  const optional = (value) => String(value ?? '').trim() || null;
  return {
    jurisdictionId: Number(form.jurisdictionId) || null,
    version: form.version ?? null,
    details: {
      projectName: optional(form.projectName),
      projectType: form.projectType?.toUpperCase() || null,
      applicantOrganization: optional(form.applicantOrganization),
      purpose: optional(form.purpose),
      description: optional(form.description),
      village: optional(form.village),
      khasraNo: optional(form.khasraNo),
      piaName: optional(form.piaName),
      piaContact: optional(form.piaContact),
      piaEmail: optional(form.piaEmail),
      siaConducted: form.siaConducted === 'yes',
      publicHearingDate: form.siaConducted === 'yes' ? optional(form.publicHearingDate) : null,
      proposedLandArea: optional(form.areaAcres),
      areaUnit: optional(form.areaAcres) ? form.areaUnit || 'ACRES' : null,
      estimatedProjectCost: optional(form.estimatedCost),
      estimatedParcels: optional(form.estimatedParcels),
      estimatedFamilies: optional(form.estimatedFamilies),
      scheduledArea: Boolean(form.scheduledArea),
    },
  };
}

export async function saveApplicationDraft(form, draftId) {
  const request = applicationRequest(form);
  const options = { demoActor: true };
  const response = draftId
    ? await apiClient.put(`/applications/${draftId}`, request, options)
    : await apiClient.post('/applications', request, options);
  return response.data.data;
}

export async function submitApplicationDraft(id) {
  const { data } = await apiClient.post(`/applications/${id}/submit`, null, { demoActor: true });
  return data.data;
}
function readSavedField(key, value) {
  if (value === LEGACY_CORRIDOR_ID && ['id', 'projectId', 'appId'].includes(key)) return DEMO_ID;
  if (key === 'id' && typeof value === 'string') return value.replace(/^FV-DEMO-(0[1-3])$/, 'FV-IND-$1');
  if (key === 'email' && value === 'ramesh.patel@demo.local') return 'ramesh.patel@example.org';
  return value;
}

export async function createApplication(formData) {
  if (USE_MOCK && !USE_APPLICATION_API) {
    await delay(600);
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const now = new Date().toISOString();
    const isDemo = isDemoTrigger(formData);

    // One continuous demo: if the demo project already exists in-session
    // (repeat walk, or ensureDemoProject() bootstrapped it for a deep link),
    // refresh its proposal fields in place so the workflow already advanced by
    // officers (stageIndex / deposit / compliance / activity) is preserved.
    if (isDemo) {
      const existing = _apps.find((a) => a.id === DEMO_ID);
      if (existing && existing.demoAnchor) {
        existing.projectName = 'Indore–Ujjain Road';
        existing.projectType = 'Highway';
        existing.state = 'MP';
        existing.district = 'Indore';
        existing.districtCode = 'IND';
        existing.landAreaAcres = Number(formData.areaAcres) || existing.landAreaAcres;
        existing.alignment = existing.alignment || {
          filename: DEMO_ALIGNMENT_FILENAME,
          size: formData.alignmentFile?.size || 12345,
          uploadedAt: now,
          geometry: buildAlignmentGeometry(existing),
        };
        existing.updatedAt = now;
        return existing;
      }
    }

    const id = isDemo ? DEMO_ID : 'app-' + Math.random().toString(36).slice(2, 14);
    const newApp = {
      id,
      ...normalizeForm(formData),
      // Demo pin: force the corridor location regardless of form selections so
      // the GIS always lands on Indore block MP:IND for this walkthrough.
      ...(isDemo
        ? {
            state: 'MP',
            district: 'Indore',
            districtCode: 'IND',
            deposit: { required: DEMO_DEPOSIT_REQUIRED, deposited: 0 },
            demoAnchor: true,
          }
        : {}),
      currentStage: STAGE_KEY_BY_INDEX[0],
      stageIndex: 0,
      scheduledArea: false,
      deposit: isDemo ? { required: DEMO_DEPOSIT_REQUIRED, deposited: 0 } : { required: 0, deposited: 0 },
      urgency: false,
      compliance: {},
      activity: [],
      appliedAt: now,
      updatedAt: now,
      assignedOfficer: null,
    };
    // If a KMZ/KML alignment was uploaded with the proposal, attach it. The
    // file itself is never parsed — the corridor geometry is generated
    // deterministically from the app id so the map always renders the same road.
    if (formData.alignmentFile) {
      newApp.alignment = {
        filename: isDemo ? DEMO_ALIGNMENT_FILENAME : formData.alignmentFile.name,
        size: formData.alignmentFile.size,
        uploadedAt: now,
        geometry: buildAlignmentGeometry(newApp),
      };
    }
    newApp.activity = buildActivity(newApp);
    newApp.compliance = seedCompliance(newApp);
    pushActivity(newApp, {
      actor: user.name || formData.applicantName || 'PIA',
      role: user.role ? `PIA / ${user.role}` : 'Applicant',
      action: 'Acquisition proposal created and filed with supporting documents',
    });
    _apps.unshift(newApp);
    return newApp;
  }
  const { data } = await apiClient.post('/applications', applicationRequest(formData), {
    demoActor: true, params: { submit: true },
  });
  return data.data;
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

// Returns { ok:true, app } when the stage advances, or { ok:false, reason:gateKey }
// when an applicable compliance gate blocks advancement.
export async function advanceApplication(id, request) {
  if (request) return workflowAction(`/applications/${id}/advance`, request);
  if (USE_MOCK) {
    await delay(400);
    const app = _apps.find((a) => a.id === id);
    if (!app) return { ok: false, reason: 'not_found' };
    if (app.currentStage === 'rejected') return { ok: false, reason: 'rejected' };

    const block = pendingGateForAdvance(app);
    if (block) return { ok: false, reason: block.key };

    if (app.stageIndex < 10) {
      app.stageIndex += 1;
      app.currentStage = STAGE_KEY_BY_INDEX[app.stageIndex];
      app.updatedAt = new Date().toISOString();
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      pushActivity(app, {
        actor: user.name || 'System',
        role: user.role || 'System',
        action: `Stage advanced to ${app.currentStage.replace(/_/g, ' ')}`,
      });
    }
    return { ok: true, app };
  }
  throw new Error("Persistent workflow actions require a workflow version.");
}

export async function rejectApplication(id, request) {
  if (request) return workflowAction(`/applications/${id}/reject`, request);
  if (USE_MOCK) {
    await delay(400);
    const app = _apps.find((a) => a.id === id);
    if (app) {
      app.currentStage = 'rejected';
      app.updatedAt = new Date().toISOString();
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      pushActivity(app, {
        actor: user.name || 'System',
        role: user.role || 'System',
        action: 'Application rejected',
      });
    }
    return app;
  }
  throw new Error("Persistent workflow actions require a workflow version.");
}

/**
 * Satisfy a compliance gate (marks it cleared and logs the action).
 * @returns {ok:true, app} | {ok:false, reason:string}
 */
/**
 * Deposit the required acquisition cost (LRB action) — a declared
 * prerequisite for the s.19(2) declaration gate (v4 Part B).
 * @returns {ok:true, app} | {ok:false, reason:string}
 */
export async function depositAmount(appId, request) {
  if (request) return workflowAction(`/applications/${appId}/deposit`, request);
  if (USE_MOCK) {
    await delay(600);
    const app = _apps.find((a) => a.id === appId);
    if (!app) return { ok: false, reason: 'not_found' };
    if (depositCleared(app)) return { ok: true, app };
    app.deposit.deposited = app.deposit.required;
    app.updatedAt = new Date().toISOString();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    pushActivity(app, {
      actor: user.name || 'LRB',
      role: user.role || 'LRB',
      action: `Acquisition cost deposit of ₹${app.deposit.required} Cr tendered — s.19(2) prerequisite met`,
    });
    // Re-evaluate the s.19(2) gate now that the deposit is in.
    app.compliance = seedCompliance(app);
    return { ok: true, app };
  }
  throw new Error("Persistent workflow actions require a workflow version.");
}

export async function satisfyGate(appId, gateKey, request) {
  if (request) return workflowAction(`/applications/${appId}/gates/${gateKey}/satisfy`, request);
  if (USE_MOCK) {
    await delay(350);
    const app = _apps.find((a) => a.id === appId);
    if (!app) return { ok: false, reason: 'not_found' };
    if (!app.compliance?.[gateKey]) return { ok: false, reason: 'gate_not_applicable' };
    if (app.compliance[gateKey].status === 'cleared') return { ok: true, app };
    // s.19(2) declares the LRB deposit a prerequisite — no officer override.
    if (gateKey === 's19_2' && !depositCleared(app)) {
      return { ok: false, reason: 'deposit_pending' };
    }
    app.compliance[gateKey].status = 'cleared';
    app.compliance[gateKey].clearedAt = new Date().toISOString();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    pushActivity(app, {
      actor: user.name || 'Officer',
      role: user.role || 'Officer',
      action: `Compliance gate ${gateKey} satisfied — record updated`,
    });
    return { ok: true, app };
  }
  throw new Error("Persistent workflow actions require a workflow version.");
}

export function isAssignedReviewer(workflow, actor) {
  if (workflow?.status !== 'ACTIVE') return false;
  const current = workflow.stages.find((record) => record.stage.code === workflow.currentStage.code);
  return current?.assignedUser ? current.assignedUser.id === actor.id
    : workflow.currentStage.responsibleRoleCode === actor.role;
}

export async function getWorkflow(id, signal) {
  const { data } = await apiClient.get(`/applications/${encodeURIComponent(id)}/workflow`, { signal });
  return data.data;
}

export async function getWorkflowHistory(id, signal) {
  const { data } = await apiClient.get(`/applications/${encodeURIComponent(id)}/workflow/history`, { signal });
  return data.data;
}

async function workflowAction(path, request) {
  const { data } = await apiClient.post(path, request, { demoActor: true });
  return data.data;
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
