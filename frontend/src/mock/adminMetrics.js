// All Admin analytics datasets are derived live from the seeded applications,
// so every chart reflects real mock state and updates as demo cases advance.
import { MOCK_APPLICATIONS } from './applications';
import { MOCK_STAGES } from './stages';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

// Cumulative counts of projects that have passed each stage → a true LARR
// funnel (stage 0 = every project, stage 10 = only completed ones).
export function buildStageFunnel(apps = MOCK_APPLICATIONS) {
  const passed = new Array(MOCK_STAGES.length).fill(0);
  for (const a of apps) {
    for (let i = 0; i <= a.stageIndex; i++) passed[i] += 1;
  }
  // Reverse so the widest bar (Project Initiation) sits at the bottom.
  return MOCK_STAGES.map((s, i) => ({ stage: s.label, count: passed[i] })).reverse();
}

// Applications grouped by month of submission, spanning the earliest filed
// month through the current month (gap months shown as zero).
export function buildVolumeData(apps = MOCK_APPLICATIONS) {
  const now = new Date();
  const firstIdx = apps.length ? Math.min(...apps.map((a) => new Date(a.appliedAt).getMonth())) : now.getMonth();
  const lastIdx = now.getMonth();

  const byMonth = new Map();
  for (const a of apps) {
    const m = new Date(a.appliedAt).getMonth();
    const row = byMonth.get(m) || { month: MONTHS[m], filed: 0, completed: 0 };
    row.filed += 1;
    if (a.stageIndex >= 10) row.completed += 1;
    byMonth.set(m, row);
  }

  const out = [];
  for (let i = firstIdx; i <= lastIdx; i++) {
    out.push(byMonth.get(i) || { month: MONTHS[i], filed: 0, completed: 0 });
  }
  return out;
}

// Pending vs closed workload per district collector (district = tehsil proxy).
export function buildCollectorWorkload(apps = MOCK_APPLICATIONS) {
  const byDistrict = new Map();
  for (const a of apps) {
    const row = byDistrict.get(a.district) || { tehsil: a.district, pending: 0, closed: 0 };
    if (a.stageIndex >= 10) row.closed += 1;
    else row.pending += 1;
    byDistrict.set(a.district, row);
  }
  return [...byDistrict.values()];
}

// Project-type mix as share-of-total percentages.
export function buildProjectTypeMix(apps = MOCK_APPLICATIONS) {
  const byType = new Map();
  for (const a of apps) byType.set(a.projectType, (byType.get(a.projectType) || 0) + 1);
  const total = apps.length || 1;
  return [...byType.entries()]
    .map(([name, value]) => ({ name, value: Math.round((value / total) * 100) }))
    .sort((x, y) => y.value - x.value);
}

// Per-state project counts for the horizontal bar list.
export function buildStateBreakdown(apps = MOCK_APPLICATIONS) {
  const byState = new Map();
  for (const a of apps) byState.set(a.state, (byState.get(a.state) || 0) + 1);
  const total = apps.length || 1;
  return [...byState.entries()]
    .map(([code, count]) => ({ state: code, count, pct: Math.round((count / total) * 100) }))
    .sort((x, y) => y.count - x.count);
}
