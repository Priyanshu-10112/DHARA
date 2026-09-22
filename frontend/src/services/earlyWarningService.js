/**
 * v5 Early Warning service — wraps the rule engine and the daily-update store
 * behind the app's USE_MOCK switch (mirrors applicationService).
 */
import { USE_MOCK } from '../config/env';
import { computeRows, summarize, computeEarlyWarning } from '../mock/earlyWarning';
import {
  logDailyUpdate as mockLogUpdate,
  getDailyUpdates,
  getAllDailyUpdates,
  getLatestDailyUpdate,
} from '../mock/dailyUpdates';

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
  if (USE_MOCK) {
    await delay();
    return mockLogUpdate(payload);
  }
  // Real backend: POST /cases/:id/daily-updates
  return payload;
}

export async function fetchDailyUpdates(appId) {
  if (USE_MOCK) {
    await delay(150);
    return getDailyUpdates(appId);
  }
  return [];
}

export async function fetchLatestDailyUpdate(appId) {
  return getLatestDailyUpdate(appId);
}

export async function fetchAllDailyUpdates() {
  if (USE_MOCK) {
    await delay(150);
    return getAllDailyUpdates();
  }
  return [];
}

export { computeEarlyWarning, computeRows };