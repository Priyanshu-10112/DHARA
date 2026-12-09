import { MOCK_APPLICATIONS } from '../mock/applications';
import { STAGE_KEY_BY_INDEX } from '../mock/stages';
import { USE_APPLICATION_API, USE_MOCK } from '../config/env';
import { apiClient } from './apiClient';
import { buildActivity, pushActivity } from '../mock/activityLog';
import { seedCompliance, pendingGateForAdvance, depositCleared } from '../mock/complianceGates';
import { seedGrievances } from '../mock/grievances';
import { DISTRICTS } from '../mock/states';
import { buildAlignmentGeometry } from '../mock/alignment';
import { DEMO_ID, DEMO_ALIGNMENT_FILENAME, DEMO_DEPOSIT_REQUIRED, buildDemoProject, isDemoApp } from '../mock/demoScenario';

// Capitalize the first letter so `highway` → `Highway`, matching the keys
// used by CIRCLE_RATE_PER_TYPE in compensation.js.
const capFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/**
 * Normalise the ApplyAcquisition form into the canonical application shape so
 * compensation, notices, reports and the GIS map work on any new project:
 *  - landAreaAcres: the form sends `areaAcres` (string); consumers read the number.
 *  - projectType:   the form sends lowercase (`highway`); rate tables key on `Highway`.
 *  - district:      the form sends the district *code*; seeded apps store the name.
 */
function normalizeForm(formData) {
  const districtInfo = DISTRICTS.find(
    (d) => d.state === formData.state && d.code === formData.district,
  );
  return {
    ...formData,
    landAreaAcres: Number(formData.areaAcres) || 1,
    projectType: capFirst(formData.projectType),
    district: districtInfo?.name || formData.district,
    districtCode: formData.district,
  };
}

// In-memory stores for mock mode (persist during the session only)
let _apps = MOCK_APPLICATIONS.map((a) => ({
  ...a,
  activity: buildActivity(a),
  compliance: seedCompliance(a),
}));
let _grievances = seedGrievances();

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

export async function getMyApplications() {
  if (USE_MOCK) {
    await delay();
    // No 'citizen' role exists in the 8-role LARR system. Officer dashboards
    // (lao, district) surface every case, so the demo returns all applications.
    // A real backend would filter by phone / assignedOfficer server-side.
    return _apps;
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

// ── Demo anchor ──
// The single-session DHARA walkthrough must always land on the SAME project id.
// Any proposal whose project name matches the demo corridor or whose alignment
// file is the trigger KMZ gets pinned to DEMO_IND_UJJAIN_001.
function isDemoTrigger(formData) {
  const name = String(formData.projectName || '')
    .trim()
    .toLowerCase()
    .replace(/[–—]/g, '-');
  const file = String(formData.alignmentFile?.name || '').trim().toLowerCase();
  return (
    name.includes('indore-ujjain') ||
    name.includes('indore ujjain') ||
    file === DEMO_ALIGNMENT_FILENAME.toLowerCase()
  );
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

// ── Live registry (single source of truth for in-session apps) ──
// Domain modules (parcels, notifications, dashboards) read through these so the
// demo project appears everywhere without a refresh.
export function getLiveApp(id) {
  return _apps.find((a) => a.id === id) || null;
}

export function getAllLiveApps() {
  return _apps.slice();
}

// Idempotent bootstrap: seeds the demo project into _apps when a deep link
// (Track / Map / dashboards) references DEMO_ID before ApplyAcquisition runs.
export function ensureDemoProject() {
  if (!USE_MOCK) return null;
  const existing = _apps.find((a) => a.id === DEMO_ID);
  if (existing) return existing;
  const demoApp = buildDemoProject();
  demoApp.activity = buildActivity(demoApp);
  demoApp.compliance = seedCompliance(demoApp);
  _apps.unshift(demoApp);
  return demoApp;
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

// ── Grievances ──

export function getGrievances(appId) {
  return _grievances.filter((g) => g.appId === appId);
}

export function getAllGrievances() {
  return _grievances;
}

export function fileGrievance(appId, form) {
  const app = _apps.find((a) => a.id === appId);
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const newG = {
    id: 'grv-' + Math.random().toString(36).slice(2, 10),
    appId,
    type: form.type,
    typeKey: form.type?.includes('s.15') ? 'objection' : 'grievance',
    name: form.name || user.name || 'Unknown',
    filedAt: new Date().toISOString(),
    subject: form.subject,
    detail: form.detail,
    status: 'filed',
    response: null,
    respondedBy: null,
    respondedAt: null,
  };
  _grievances.unshift(newG);
  if (app) {
    pushActivity(app, {
      actor: newG.name,
      role: form.type?.includes('s.15') ? 'Objector' : 'Complainant',
      action: `${form.type} filed — ${form.subject}`,
    });
  }
  return newG;
}

export function respondGrievance(id, text) {
  const g = _grievances.find((x) => x.id === id);
  if (!g) return null;
  g.status = 'under_review';
  g.response = text;
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  g.respondedBy = user.name || 'Officer';
  g.respondedAt = new Date().toISOString();
  const app = _apps.find((a) => a.id === g.appId);
  if (app) {
    pushActivity(app, {
      actor: g.respondedBy,
      role: user.role || 'Officer',
      action: `Responded to grievance/objection: ${g.subject}`,
    });
  }
  return g;
}