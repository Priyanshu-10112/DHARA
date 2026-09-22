// Mock grievance / objection data — seeded across the 6 demo applications.
// Fields follow the field schema used by the service layer.

export const MOCK_GRIEVANCES = [
  {
    id: 'grv-001',
    appId: 'proj-a1b2c3d4e5f6',   // NH-46 Bhopal-Hoshangabad Widening
    type: 'Objection · s.15',
    typeKey: 'objection',
    name: 'Ramesh Tiwari',
    filedAt: '2026-08-29T14:30:00Z',
    subject: 'Disputed khasra boundaries on survey map',
    detail: 'The survey team marked khasra 123/2 partly inside our family holding. Please revise.',
    status: 'under_review',
    response: 'Query raised with Survey Team for re-marking; deadline 5 Sep.',
    respondedBy: 'Priya Sharma',
    respondedAt: '2026-08-30T09:15:00Z',
  },
  {
    id: 'grv-002',
    appId: 'proj-a1b2c3d4e5f6',   // NH-46
    type: 'Grievance · s.31',
    typeKey: 'grievance',
    name: 'Anil Verma',
    filedAt: '2026-09-02T10:00:00Z',
    subject: 'Exclusion of structure value from market assessment',
    detail: 'My farmhouse was not considered in the land valuation report despite being within the acquired parcel.',
    status: 'filed',
    response: null,
    respondedBy: null,
    respondedAt: null,
  },
  {
    id: 'grv-003',
    appId: 'proj-b2c3d4e5f6a1',   // Indore Metro
    type: 'Objection · s.15',
    typeKey: 'objection',
    name: 'Meera Joshi',
    filedAt: '2026-08-20T11:45:00Z',
    subject: 'Request for reduced acquisition area',
    detail: 'The metro alignment was changed; only 20% of my land is now affected. Request revised award.',
    status: 'resolved',
    response: 'Revised survey completed. Award updated; balance compensation released.',
    respondedBy: 'Priya Sharma',
    respondedAt: '2026-08-25T16:00:00Z',
  },
  {
    id: 'grv-004',
    appId: 'proj-c3d4e5f6a1b2',   // Narmada Canal — Jabalpur (Scheduled Area)
    type: 'Objection · s.15',
    typeKey: 'objection',
    name: 'Devram Padavi',
    filedAt: '2026-08-15T09:00:00Z',
    subject: 'Gram Sabha consent not obtained under PESA',
    detail: 'The canal passes through Scheduled Area; prior Gram Sabha consent was not sought as required by s.41(3).',
    status: 'escalated',
    response: 'Awaiting State Government clarification on PESA exemption order.',
    respondedBy: 'Ramesh Tiwari',
    respondedAt: '2026-08-28T14:20:00Z',
  },
  {
    id: 'grv-005',
    appId: 'proj-c3d4e5f6a1b2',   // Narmada Canal
    type: 'Grievance · s.31',
    typeKey: 'grievance',
    name: 'Sarojini Devi',
    filedAt: '2026-08-18T13:10:00Z',
    subject: 'Non-disbursement of subsistence allowance',
    detail: 'Family displaced 2 months ago; subsistence allowance as per Schedule III has not been paid.',
    status: 'filed',
    response: null,
    respondedBy: null,
    respondedAt: null,
  },
  {
    id: 'grv-006',
    appId: 'proj-d4e5f6a1b2c3',   // Bengaluru Industrial Corridor
    type: 'Objection · s.15',
    typeKey: 'objection',
    name: 'S. Rajappa',
    filedAt: '2026-08-10T10:30:00Z',
    subject: 'Road access to remaining land blocked post-possession',
    detail: 'Acquisition of 321/4 has cut off vehicular access to my remaining agricultural land.',
    status: 'under_review',
    response: 'Surveyed for alternative access road; proposal submitted to PWD.',
    respondedBy: 'Ramesh Tiwari',
    respondedAt: '2026-08-30T11:00:00Z',
  },
  {
    id: 'grv-007',
    appId: 'proj-e5f6a1b2c3d4',   // Pune Solar Park Phase 2
    type: 'Grievance · s.31',
    typeKey: 'grievance',
    name: 'Sharad Deshmukh',
    filedAt: '2026-08-01T08:45:00Z',
    subject: 'Request for job reservation as land-for-labourless',
    detail: 'Family is landless agricultural labourers; request reservation of 2 permanent jobs as per Schedule III.',
    status: 'resolved',
    response: '2 jobs sanctioned in project O&M phase; offer letters issued.',
    respondedBy: 'Kavitha Devi',
    respondedAt: '2026-08-15T17:30:00Z',
  },
  {
    id: 'grv-008',
    appId: 'proj-f6a1b2c3d4e5',   // Jaipur-Delhi High Speed Rail
    type: 'Objection · s.15',
    typeKey: 'objection',
    name: 'Rajendra Meena',
    filedAt: '2026-07-25T16:00:00Z',
    subject: 'Market value computation excludes recent sale deed values',
    detail: 'Collector rate should reflect 2024-25 circle rates, not 2021-22 as per the award.',
    status: 'filed',
    response: null,
    respondedBy: null,
    respondedAt: null,
  },
  {
    id: 'grv-009',
    appId: 'proj-f6a1b2c3d4e5',   // Jaipur-Delhi HSR
    type: 'Grievance · s.31',
    typeKey: 'grievance',
    name: 'Kamla Devi',
    filedAt: '2026-08-05T12:00:00Z',
    subject: 'Replacement housing not provided as per Schedule III',
    detail: 'R&R schedule promised a replacement house in the township; construction has not started 40 days after award.',
    status: 'under_review',
    response: 'Township land acquisition in progress; deadline 15 Sep.',
    respondedBy: 'Kavitha Devi',
    respondedAt: '2026-08-22T10:40:00Z',
  },
];

/**
 * Deep-copy grievances so mutations don't leak across reloads.
 */
export function seedGrievances() {
  return MOCK_GRIEVANCES.map((g) => ({ ...g }));
}