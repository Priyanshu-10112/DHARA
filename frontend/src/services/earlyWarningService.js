/**
 * v5 Early Warning service — wraps the rule engine and the daily-update store
 * behind the app's USE_MOCK switch (mirrors applicationService).
 */
import { USE_MOCK } from '../config/env';
import { computeRows, summarize, computeEarlyWarning } from '../mock/earlyWarning';
import { caseAction, getMyApplications } from './applicationService';
import axios from 'axios';
import { API_BASE_URL } from '../config/env';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

/**
 * Compute Early Warning for a list of applications.
 * @returns rows: [{ app, ew }] sorted status-rank desc then most stuck first.
 */
export async function getEarlyWarningRows(apps) {
  if (USE_MOCK) await delay();
  const rows = computeRows(apps);
  return rows.sort((a, b) => {
    if (a.ew.rank !== b.ew.rank) return b.ew.rank - a.ew.rank;
    return b.ew.elapsedDays - a.ew.elapsedDays;
  });
}

/** Counts by status for the KPI strip. */
export async function getEarlyWarningSummary(apps) {
  if (USE_MOCK) await delay();
  return summarize(apps);
}

/** Log a daily field/workflow update for a case. */
export async function logFieldUpdate(payload) {
  const result = await caseAction(payload.appId, 'daily-update', payload);
  if (!result.ok) throw Error(result.reason);
  return result.app;
}
export async function fetchAllDailyUpdates() {
  if (!USE_MOCK) return (await axios.get(API_BASE_URL + '/daily-updates')).data;
  return (await getMyApplications()).flatMap(a=>a.dailyUpdates).sort((a,b)=>b.at.localeCompare(a.at));
}
export async function fetchDailyUpdates(id) { return (await fetchAllDailyUpdates()).filter(u=>u.appId===id).reverse(); }
export async function fetchLatestDailyUpdate(id) { return (await fetchDailyUpdates(id)).at(-1); }
export { computeEarlyWarning, computeRows };