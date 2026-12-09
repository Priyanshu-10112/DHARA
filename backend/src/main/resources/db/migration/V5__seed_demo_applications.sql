-- Fictional projects and reference labels for the DHARA demonstration only.
INSERT INTO dhara.jurisdictions(name, code, type, parent_id)
VALUES ('Depalpur', 'MP-IND-DEPALPUR', 'TEHSIL', 5),
       ('Sanwer', 'MP-IND-SANWER', 'TEHSIL', 5);

INSERT INTO dhara.applications (
    id, case_number, applicant_id, jurisdiction_id, project_name, project_type, applicant_organization,
    purpose, description, village, khasra_no, pia_name, pia_contact, pia_email, sia_conducted,
    proposed_land_area, area_unit, estimated_project_cost, estimated_parcels, estimated_families,
    status, created_at, updated_at, submitted_at
) VALUES
    (1, 'DHARA-MP-2026-000001', 1, (SELECT id FROM dhara.jurisdictions WHERE code = 'MP-IND-DEPALPUR'),
     'Indore Western Bypass Expansion', 'HIGHWAY', 'National Highways Authority of India (NHAI)',
     'Improve regional connectivity, reduce congestion and support economic development.',
     'The proposed project involves expansion of highway infrastructure in the Indore region, including road widening, service roads, junction improvements and associated public infrastructure. The objective is to improve regional connectivity, reduce congestion and support economic development.',
     'Narmada Vihar West (Demo)', 'DEMO-DEP-101', 'National Highways Authority of India (NHAI)',
     'bypass.projectdesk@example.com', 'bypass.projectdesk@example.com', false,
     125, 'HECTARES', 8500000000, 48, 72, 'SUBMITTED',
     '2026-10-05 10:00+05:30', '2026-10-05 11:00+05:30', '2026-10-05 11:00+05:30'),
    (2, 'DHARA-MP-2026-000002', 7, 12,
     'Dewas Industrial Corridor', 'INDUSTRIAL', 'Bharat Infrastructure Demo Ltd.',
     'Improve industrial access and freight movement.', 'A fictional industrial access corridor near Sonkatch.',
     'Malwa Niketan (Demo)', 'DEMO-SON-201', 'Bharat Infrastructure Demo Ltd.',
     'dewas.corridor@example.com', 'dewas.corridor@example.com', false,
     85, 'HECTARES', 4250000000, 32, 46, 'SUBMITTED',
     '2026-10-06 10:00+05:30', '2026-10-06 11:00+05:30', '2026-10-06 11:00+05:30'),
    (3, 'DHARA-MP-2026-000003', 7, 11,
     'Ujjain Railway Connectivity Project', 'RAILWAY', 'Indian Railways',
     'Improve regional railway connectivity.', 'A fictional siding and station access project.',
     'Shipra Vihar (Demo)', 'DEMO-UJJ-301', 'Indian Railways',
     'ujjain.rail@example.com', 'ujjain.rail@example.com', false,
     42, 'HECTARES', 2800000000, 24, 30, 'SUBMITTED',
     '2026-10-07 10:00+05:30', '2026-10-07 11:00+05:30', '2026-10-07 11:00+05:30'),
    (4, 'DHARA-MP-2026-000004', 1, 10,
     'Dhar Regional Road Expansion', 'HIGHWAY', 'Madhya Pradesh Public Works Department',
     'Improve regional road safety.', 'A fictional road widening proposal in Dhar tehsil.',
     'Vindhya Niketan (Demo)', 'DEMO-DHAR-401', 'Madhya Pradesh Public Works Department',
     'dhar.roads@example.com', 'dhar.roads@example.com', false,
     65, 'HECTARES', 3100000000, 28, 41, 'SUBMITTED',
     '2026-10-08 10:00+05:30', '2026-10-08 11:00+05:30', '2026-10-08 11:00+05:30'),
    (5, NULL, 1, 5, 'Indore Urban Infrastructure Development', 'URBAN', 'Indore Municipal Corporation',
     'Improve urban road links.', 'A fictional municipal road and drainage proposal.',
     NULL, NULL, 'Indore Municipal Corporation', NULL, NULL, false,
     28, 'HECTARES', 1800000000, NULL, NULL, 'DRAFT',
     '2026-10-09 10:00+05:30', '2026-10-09 10:00+05:30', NULL),
    (6, NULL, 7, (SELECT id FROM dhara.jurisdictions WHERE code = 'MP-IND-SANWER'),
     'Sanwer Logistics Park', 'INDUSTRIAL', 'Aarav Industrial Development Demo Pvt. Ltd.',
     'Improve freight consolidation.', 'A fictional logistics facility near Sanwer.',
     NULL, NULL, 'Aarav Industrial Development Demo Pvt. Ltd.', NULL, NULL, false,
     50, 'HECTARES', 2450000000, NULL, NULL, 'DRAFT',
     '2026-10-10 10:00+05:30', '2026-10-10 10:00+05:30', NULL);

INSERT INTO dhara.application_history (application_id, actor_id, action, previous_status, new_status, created_at)
SELECT id, applicant_id, 'CREATED', NULL, 'DRAFT', created_at FROM dhara.applications WHERE id BETWEEN 1 AND 6
UNION ALL
SELECT id, applicant_id, 'SUBMITTED', 'DRAFT', 'SUBMITTED', submitted_at
FROM dhara.applications WHERE id BETWEEN 1 AND 6 AND status = 'SUBMITTED';

ALTER TABLE dhara.applications ALTER COLUMN id RESTART WITH 7;
ALTER SEQUENCE dhara.case_reference_seq RESTART WITH 5;
