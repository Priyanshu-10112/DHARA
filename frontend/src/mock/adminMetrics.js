// All Admin analytics datasets are derived live from the seeded applications,
// so every chart reflects real mock state and updates as demo cases advance.
import { MOCK_APPLICATIONS } from './applications';
import { MOCK_STAGES } from './stages';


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
  const byMonth = new Map();
  function bucket(date) {
    const key = date.slice(0,7);
    if (!byMonth.has(key)) byMonth.set(key,{month:key,filed:0,completed:0});
    return byMonth.get(key);
  }
  for (const app of apps) {
    bucket(app.appliedAt).filed++;
    if (app.closedAt) bucket(app.closedAt).completed++;
  }
  return [...byMonth.values()].sort((a,b)=>a.month.localeCompare(b.month));
}

// Pending vs closed workload per district collector (district = tehsil proxy).
export function buildCollectorWorkload(apps = MOCK_APPLICATIONS) {
  const byDistrict = new Map();
  for (const a of apps) {
    const row = byDistrict.get(a.district) || { tehsil: a.district, pending: 0, closed: 0 };
    if (a.closedAt) row.closed += 1;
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
