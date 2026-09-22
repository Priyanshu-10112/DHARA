/**
 * R&R Workspace — Rehabilitation & Resettlement (LARR Act 2013, Part VI)
 *
 * Three distinct statutory offices, NOT one generic monitoring office (v4 spec):
 *   1. Administrator for R&R — s.43: census/survey, draft R&R scheme, s.16 implementation
 *   2. Commissioner for R&R — s.44(1)/(2): supervise/monitor, approve draft scheme (s.17(2))
 *   3. Commissioner (s.44(3)): social audit after implementation
 *   4. R&R Committee — s.45: project-level committee functions when threshold applies
 */

/** Affected-family register per district (seeded demo families across R&R projects). */
export const RNR_FAMILIES = [
  { id: 'RNF-001', projectId: 'proj-a1b2c3d4e5f6', district: 'Bhopal',      name: 'Ramesh Yadav',  village: 'Khandwa',     size: 4, contact: '98xxxx2101', entitlements: ['Housing', 'Employment', 'Annuity'],   delivered: ['Housing'], status: 'partial' },
  { id: 'RNF-002', projectId: 'proj-a1b2c3d4e5f6', district: 'Bhopal',      name: 'Sunita Bai',    village: 'Khandwa',     size: 6, contact: '98xxxx2102', entitlements: ['Housing', 'Employment', 'Scholarship'], delivered: ['Housing', 'Employment', 'Scholarship'], status: 'complete' },
  { id: 'RNF-003', projectId: 'proj-b2c3d4e5f6a1', district: 'Indore',      name: 'Mohan Patel',   village: 'Rajendra Nagar', size: 3, contact: '91xxxx3301', entitlements: ['Housing', 'Annuity'], delivered: [], status: 'pending' },
  { id: 'RNF-004', projectId: 'proj-c3d4e5f6a1b2', district: 'Jabalpur',    name: 'Geeta Tiwari',  village: 'Vijay Nagar',   size: 5, contact: '92xxxx4401', entitlements: ['Housing', 'Employment', 'Annuity'], delivered: ['Housing', 'Employment'], status: 'partial' },
  { id: 'RNF-005', projectId: 'proj-c3d4e5f6a1b2', district: 'Jabalpur',    name: 'Deepak Jain',   village: 'Vijay Nagar',   size: 2, contact: '92xxxx4402', entitlements: ['Housing', 'Annuity'], delivered: ['Housing', 'Annuity'], status: 'complete' },
  { id: 'RNF-006', projectId: 'proj-d4e5f6a1b2c3', district: 'Bangalore Urban', name: 'Anand Kumar', village: 'Yelahanka',   size: 2, contact: '93xxxx5501', entitlements: ['Housing', 'Annuity'], delivered: ['Housing', 'Annuity'], status: 'complete' },
  { id: 'RNF-007', projectId: 'proj-d4e5f6a1b2c3', district: 'Bangalore Urban', name: 'Kavya N.',    village: 'Yelahanka',   size: 4, contact: '93xxxx5502', entitlements: ['Housing', 'Employment', 'Annuity'], delivered: ['Housing'], status: 'partial' },
  { id: 'RNF-008', projectId: 'proj-e5f6a1b2c3d4', district: 'Pune',        name: 'Sharad Deshmukh', village: 'Wadgaon', size: 5, contact: '94xxxx6601', entitlements: ['Housing', 'Employment', 'Scholarship', 'Land Allotment'], delivered: ['Housing', 'Employment', 'Scholarship', 'Land Allotment'], status: 'complete' },
  { id: 'RNF-009', projectId: 'proj-f6a1b2c3d4e5', district: 'Jaipur',      name: 'Meena Kumari',  village: 'Sodala',     size: 3, contact: '95xxxx7701', entitlements: ['Housing', 'Employment', 'Annuity'], delivered: [], status: 'pending' },
  { id: 'RNF-010', projectId: 'proj-f6a1b2c3d4e5', district: 'Jaipur',      name: 'Lal Bahadur',   village: 'Sodala',     size: 6, contact: '95xxxx7702', entitlements: ['Housing', 'Annuity'], delivered: [], status: 'pending' },
];

export const ENTITLEMENT_DEFS = [
  { key: 'Housing',       label: 'Housing Unit / Plot',          desc: 'One-time alternative housing or plot (Third Schedule)' },
  { key: 'Employment',    label: 'Employment',                   desc: 'One member of the affected family offered job / self-employment' },
  { key: 'Annuity',       label: 'Annuity',                      desc: '₹5,000/month annuity for 20 years, inflation-indexed' },
  { key: 'Scholarship',   label: 'Scholarship',                  desc: 'Educational allowance for dependent children' },
  { key: 'Land Allotment',label: 'Land–for–Land',                desc: 'Resettlement plot where diminishing land applies' },
  { key: 'Allotment Allow',label: 'One-time Resettlement Allow', desc: '₹50,000 one-time resettlement allowance' },
];

/** Delivery progress by scheme (aggregate, ₹/families). */
export const RNR_DELIVERY = [
  { scheme: 'Housing',     entitled: 820, delivered: 640 },
  { scheme: 'Employment',  entitled: 620, delivered: 510 },
  { scheme: 'Annuity',     entitled: 480, delivered: 390 },
  { scheme: 'Scholarship', entitled: 310, delivered: 280 },
  { scheme: 'Land Allotment', entitled: 180, delivered: 90 },
];

/** Draft R&R scheme status per project — Administrator prepares, Collector vets (s.17(1)), Commissioner approves (s.17(2)). */
export const RNR_SCHEMES = [
  { projectId: 'proj-a1b2c3d4e5f6', project: 'NH-46 Bhopal–Hoshangabad Widening', district: 'Bhopal', draft: 'submitted', collectorReview: 'cleared', commissioner: 'approved', familiesCovered: 214, publishedAt: '2026-07-02', status: 'approved' },
  { projectId: 'proj-b2c3d4e5f6a1', project: 'Indore Metro Rail Corridor',         district: 'Indore', draft: 'submitted', collectorReview: 'pending',  commissioner: '—',           familiesCovered: 96,  publishedAt: null,            status: 'under_review' },
  { projectId: 'proj-c3d4e5f6a1b2', project: 'Narmada Irrigation Canal',           district: 'Jabalpur', draft: 'in_progress', collectorReview: '—',      commissioner: '—',           familiesCovered: 182, publishedAt: null,            status: 'draft' },
  { projectId: 'proj-d4e5f6a1b2c3', project: 'Bengaluru Industrial Corridor',      district: 'Bangalore Urban', draft: 'submitted', collectorReview: 'cleared', commissioner: 'approved', familiesCovered: 402, publishedAt: '2026-08-11', status: 'approved' },
  { projectId: 'proj-e5f6a1b2c3d4', project: 'Pune Solar Park Phase 2',            district: 'Pune', draft: 'submitted', collectorReview: 'cleared', commissioner: 'approved', familiesCovered: 520, publishedAt: '2026-07-09', status: 'approved' },
  { projectId: 'proj-f6a1b2c3d4e5', project: 'Jaipur-Delhi High Speed Rail',       district: 'Jaipur', draft: 'in_progress', collectorReview: '—',      commissioner: '—',           familiesCovered: 128, publishedAt: null,            status: 'draft' },
];

/** Social audit — conducted by the Commissioner under s.44(3) after scheme implementation. */
export const RNR_AUDITS = [
  { auditId: 'SR-2026-01', projectId: 'proj-e5f6a1b2c3d4', project: 'Pune Solar Park Phase 2',      auditedAt: '2026-07-28', coverage: 512, findings: 3, complaints: 7, resolvedAction: '17 of 19 action points closed', cert: 'clearance_pending', district: 'Pune' },
  { auditId: 'SR-2026-02', projectId: 'proj-a1b2c3d4e5f6', project: 'NH-46 Bhopal–Hoshangabad',     auditedAt: '2026-08-15', coverage: 208, findings: 1, complaints: 2, resolvedAction: 'Action plan under monitoring', cert: 'cleared', district: 'Bhopal' },
  { auditId: 'SR-2026-03', projectId: 'proj-d4e5f6a1b2c3', project: 'Bengaluru Industrial Corridor', auditedAt: '2026-08-30', coverage: 396, findings: 5, complaints: 11, resolvedAction: '2 vectors escalated to R&R Committee', cert: 'in_progress', district: 'Bangalore Urban' },
];

export function rnrCounts() {
  const total = RNR_FAMILIES.length;
  const complete = RNR_FAMILIES.filter((f) => f.status === 'complete').length;
  const partial = RNR_FAMILIES.filter((f) => f.status === 'partial').length;
  const pending = RNR_FAMILIES.filter((f) => f.status === 'pending').length;
  return { total, complete, partial, pending };
}