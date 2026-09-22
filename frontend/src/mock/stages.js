/**
 * 11-Stage Land Acquisition Workflow (LARR Act 2013)
 * From project initiation to possession & project execution
 */
export const MOCK_STAGES = [
  {
    index: 0,
    key: 'project_initiation',
    label: 'Project Initiation',
    description: 'LRB creates project with purpose, scope, DPR, and budget. PIA submits acquisition proposal.',
    owner: 'PIA',
    deadlineHours: 0,
  },
  {
    index: 1,
    key: 'land_identification',
    label: 'Land Identification & Survey',
    description: 'Villages and plots identified. GIS mapping, cadastral overlay, and land survey completed.',
    owner: 'Survey Team',
    deadlineHours: 720,
  },
  {
    index: 2,
    key: 'sia_public_hearing',
    label: 'SIA & Public Hearing',
    description: 'Social Impact Assessment conducted. Public hearing held. Expert group appraisal completed.',
    owner: 'SIA Expert',
    deadlineHours: 1440,
  },
  {
    index: 3,
    key: 'statutory_notifications',
    label: 'Statutory Notifications',
    description: 'Preliminary notification issued under Section 11. Published in official gazette and local newspapers.',
    owner: 'Collector',
    deadlineHours: 168,
  },
  {
    index: 4,
    key: 'objections_hearing',
    label: 'Objections & Hearing',
    description: 'Objections received from interested parties. Hearing conducted by LAO. Examination and recommendation made.',
    owner: 'LAO',
    deadlineHours: 720,
  },
  {
    index: 5,
    key: 'declaration_measurement',
    label: 'Declaration & Measurement',
    description: 'Declaration issued under Section 19. Land marked, measured, and surveyed for acquisition.',
    owner: 'LAO',
    deadlineHours: 336,
  },
  {
    index: 6,
    key: 'enquiry_valuation',
    label: 'Enquiry & Valuation',
    description: 'Claims collected. Enquiry by Collector. Market value of land determined. Compensation assessed.',
    owner: 'FVO',
    deadlineHours: 360,
  },
  {
    index: 7,
    key: 'award_compensation',
    label: 'Award & Compensation',
    description: 'Land Acquisition Award and R&R Award determined. Compensation calculated per LARR Act provisions.',
    owner: 'Collector',
    deadlineHours: 720,
  },
  {
    index: 8,
    key: 'payment',
    label: 'Payment Disbursement',
    description: 'Compensation and R&R entitlements disbursed to eligible affected persons. Payment receipts generated.',
    owner: 'Finance Authority',
    deadlineHours: 720,
  },
  {
    index: 9,
    key: 'rr_implementation',
    label: 'R&R Implementation',
    description: 'Resettlement and rehabilitation benefits delivered. Livelihood restoration programmes implemented.',
    owner: 'R&R Authority',
    deadlineHours: 1440,
  },
  {
    index: 10,
    key: 'possession_execution',
    label: 'Possession & Project Execution',
    description: 'Possession taken under Section 38. Land handed over to PIA. Infrastructure project execution begins.',
    owner: 'PIA',
    deadlineHours: 0,
  },
];

export const STAGE_KEY_BY_INDEX = MOCK_STAGES.map((s) => s.key);
