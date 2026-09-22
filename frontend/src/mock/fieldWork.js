/**
 * Field Verification — site inspection records (v4 Part C)
 * Mobile collection: survey / measurement / verification / R&R field updates,
 * with geo-tagged time-stamped evidence. Owned by LAO / District after review
 * at the District Collector level per the v4 spec.
 */
import { MOCK_APPLICATIONS } from './applications';
import { DEMO_ID, buildDemoFieldTasks } from './demoScenario';

const HOST = { 'proj-a1b2c3d4e5f6': { lat: 23.2599,  lng: 77.4126 }, // Bhopal
               'proj-b2c3d4e5f6a1': { lat: 22.7196,  lng: 75.8577 }, // Indore
               'proj-c3d4e5f6a1b2': { lat: 23.1815,  lng: 79.9864 }, // Jabalpur
               'proj-d4e5f6a1b2c3': { lat: 13.0827,  lng: 77.5870 }, // Bangalore Urban
               'proj-e5f6a1b2c3d4': { lat: 18.5220,  lng: 73.8569 }, // Pune
               'proj-f6a1b2c3d4e5': { lat: 26.9124,  lng: 75.7873 }, // Jaipur
               [DEMO_ID]:            { lat: 22.7196,  lng: 75.8577 }, // Indore–Ujjain Road demo
             };

// Static seeded tasks + demo project field tasks (built on the fly).
export const FIELD_TASKS = [
  ...buildDemoFieldTasks(),
  { id: 'FV-041', projectId: 'proj-a1b2c3d4e5f6', khasra: '123/2', type: 'Survey',   status: 'verified', verifiedBy: 'LAA/LAO · Bhopal', verifiedAt: '2026-09-02T10:20:00Z', tech: 'GPS + GNSS, ±0.6m', photos: 3, notes: 'Boundary pillars intact; 1 encroachment flagged' },
  { id: 'FV-042', projectId: 'proj-b2c3d4e5f6a1', khasra: '456/1', type: 'Measurement', status: 'uploaded',  verifiedBy: null,           verifiedAt: null,                  tech: 'Total Station',        photos: 4, notes: 'Measured 18.2 acres; join sheet pending' },
  { id: 'FV-043', projectId: 'proj-c3d4e5f6a1b2', khasra: '789/3', type: 'R&R Survey',  status: 'review',    verifiedBy: null,           verifiedAt: null,                  tech: 'Tablet form',          photos: 2, notes: 'Family census 8/96 households remaining' },
  { id: 'FV-044', projectId: 'proj-d4e5f6a1b2c3', khasra: '321/4', type: 'Verification', status: 'verified', verifiedBy: 'District Collector · Bengaluru', verifiedAt: '2026-09-03T13:45:00Z', tech: 'GNSS RTK',          photos: 5, notes: 'No protected trees on affected alignments' },
  { id: 'FV-045', projectId: 'proj-f6a1b2c3d4e5', khasra: '888/1', type: 'Measurement', status: 'pending',   verifiedBy: null,           verifiedAt: null,                  tech: 'Drone orthomosaic',    photos: 0, notes: 'Scheduled moisture-window survey 2026-09-09' },
  { id: 'FV-046', projectId: 'proj-e5f6a1b2c3d4', khasra: '654/2', type: 'Possession',  status: 'verified', verifiedBy: 'LAA/LAO · Pune', verifiedAt: '2026-08-18T09:05:00Z', tech: 'Geo-tag + handover',   photos: 2, notes: 'Possession taken, handover memo signed u/s 38' },
];

/** KPI roll-up used by the field panel. */
export const fieldStats = (role = 'field') => {
  const total = FIELD_TASKS.length;
  const pending = FIELD_TASKS.filter((t) => t.status === 'pending').length;
  const review = FIELD_TASKS.filter((t) => t.status === 'review').length;
  const uploaded = FIELD_TASKS.filter((t) => t.status === 'uploaded').length;
  const verified = FIELD_TASKS.filter((t) => t.status === 'verified').length;
  // District sees the review queue; LAO sees its own verification queue.
  const queue = role === 'district' ? review : pending + review;
  return { total, pending, review, uploaded, verified, queue };
};

/** Coordinates anchored near each project's host district for realistic geo-tags. */
export function coordsFor(task) {
  const base = HOST[task.projectId] || { lat: 23.25, lng: 77.5 };
  // Deterministic jitter so each task has its own "captured location".
  const n = parseInt(task.id.replace(/\D/g, ''), 10);
  return {
    lat: +(base.lat + ((n % 7) - 3) * 0.002).toFixed(4),
    lng: +(base.lng + ((n % 5) - 2) * 0.002).toFixed(4),
  };
}

/** App label for a projectId — used by the panel. */
export function projectLabelFor(projectId) {
  const app = MOCK_APPLICATIONS.find((a) => a.id === projectId);
  return app ? app.projectName : projectId;
}