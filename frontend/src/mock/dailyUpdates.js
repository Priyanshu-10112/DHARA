/**
 * v5 — Daily Field / Workflow Update (Part D)
 *
 * Officers record a daily status line per case: what happened, what evidence is
 * missing, and why work is pending. The Early Warning rule layer reads these
 * alongside SLA/compliance data to produce operational alerts.
 *
 * In-memory store for mock mode (session-persistent), mirroring the
 * applicationService pattern. A real backend would persist these server-side.
 */
let _seq = 0;

/** Seeded example updates so the daily feed looks real on first load. */
const _updates = [
  {
    id: 'DU-0001',
    appId: 'proj-a1b2c3d4e5f6',
    officer: 'Priya Sharma',
    role: 'lao',
    at: '2026-09-05T11:20:00Z',
    status: 'blocked',
    observation: 'Field visit done; parcel boundary mismatch with cadastral record.',
    missingEvidence: 'Updated cadastral map / field measurement sheet',
    pendingReason: 'Awaiting survey re-verification from Revenue Circle',
  },
  {
    id: 'DU-0002',
    appId: 'proj-b2c3d4e5f6a1',
    officer: 'Ramesh Tiwari',
    role: 'district',
    at: '2026-09-04T09:05:00Z',
    status: 'completed',
    observation: 'Objection hearing concluded; all parties heard.',
    missingEvidence: '',
    pendingReason: '',
  },
];

function seqId() {
  _seq += 1;
  return 'DU-' + String(_seq).padStart(4, '0');
}

/**
 * Log a daily update for a case.
 * @returns the stored record
 */
export function logDailyUpdate({ appId, officer, role, status, observation, missingEvidence, pendingReason }) {
  const rec = {
    id: seqId(),
    appId,
    officer: officer || 'Officer',
    role: role || 'lao',
    at: new Date().toISOString(),
    status,
    observation: observation || '',
    missingEvidence: missingEvidence || '',
    pendingReason: pendingReason || '',
  };
  _updates.push(rec);
  return rec;
}

/** All updates for one case, oldest first. */
export function getDailyUpdates(appId) {
  return _updates.filter((u) => u.appId === appId);
}

/** Latest update for a case (or null). */
export function getLatestDailyUpdate(appId) {
  const list = getDailyUpdates(appId);
  return list.length ? list[list.length - 1] : null;
}

/** All updates across all cases, newest first (for the feed). */
export function getAllDailyUpdates() {
  return [..._updates].reverse();
}
