INSERT INTO dhara.workflow_stages (id, code, display_name, description, sequence_order, responsible_label, responsible_role_code) VALUES
    (1, 'project_initiation', 'Project Initiation', 'LRB creates project with purpose, scope, DPR, and budget. PIA submits acquisition proposal.', 0, 'PIA', 'pia'),
    (2, 'land_identification', 'Land Identification & Survey', 'Villages and plots identified. GIS mapping, cadastral overlay, and land survey completed.', 1, 'Survey Team', NULL),
    (3, 'sia_public_hearing', 'SIA & Public Hearing', 'Social Impact Assessment conducted. Public hearing held. Expert group appraisal completed.', 2, 'SIA Expert', NULL),
    (4, 'statutory_notifications', 'Statutory Notifications', 'Preliminary notification issued under Section 11. Published in official gazette and local newspapers.', 3, 'Collector', 'district'),
    (5, 'objections_hearing', 'Objections & Hearing', 'Objections received from interested parties. Hearing conducted by LAO. Examination and recommendation made.', 4, 'LAO', 'lao'),
    (6, 'declaration_measurement', 'Declaration & Measurement', 'Declaration issued under Section 19. Land marked, measured, and surveyed for acquisition.', 5, 'LAO', 'lao'),
    (7, 'enquiry_valuation', 'Enquiry & Valuation', 'Claims collected. Enquiry by Collector. Market value of land determined. Compensation assessed.', 6, 'FVO', NULL),
    (8, 'award_compensation', 'Award & Compensation', 'Land Acquisition Award and R&R Award determined. Compensation calculated per LARR Act provisions.', 7, 'Collector', 'district'),
    (9, 'payment', 'Payment Disbursement', 'Compensation and R&R entitlements disbursed to eligible affected persons. Payment receipts generated.', 8, 'Finance Authority', NULL),
    (10, 'rr_implementation', 'R&R Implementation', 'Resettlement and rehabilitation benefits delivered. Livelihood restoration programmes implemented.', 9, 'R&R Authority', 'rr'),
    (11, 'possession_execution', 'Possession & Project Execution', 'Possession taken under Section 38. Land handed over to PIA. Infrastructure project execution begins.', 10, 'PIA', 'pia');

INSERT INTO dhara.compliance_gates (id, code, section, display_name, description, stage_id, scheduled_area_only, needs_deposit, checklist)
VALUES
    (1, 's19_2', 's.19(2)', 'Declaration Publication', 'Publication and acquisition-cost deposit demonstration.', 6, FALSE, TRUE,
     E'R&R scheme approved & published (s.17(2))\nGazette notification published\nNotice published in 2 local newspapers\nLRB has deposited the acquisition cost'),
    (2, 's38', 's.38', 'Possession After Compensation', 'Award, treasury and payment demonstration before possession.', 11, FALSE, FALSE,
     E'Final compensation award issued\nFull amount deposited with Treasury\nBalance consideration paid to affected persons'),
    (3, 's41_3', 's.41(3)', 'Scheduled Area Consultation', 'Consultation and recommendation demonstration for scheduled area cases.', 3, TRUE, FALSE,
     E'Gram Sabha / Panchayat consulted\nPrior recommendation obtained under PESA\nFifth Schedule compliance recorded');
