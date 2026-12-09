-- All people, email addresses and affiliations in this fixture are synthetic.
INSERT INTO roles (id, code, display_name, description) VALUES
    (1, 'lrb', 'Land Requiring Body', 'Demonstrates the organization requesting acquisition.'),
    (2, 'lao', 'Land Acquisition Officer', 'Demonstrates district-level case processing.'),
    (3, 'district', 'District Administration', 'Demonstrates the District Collector dashboard.'),
    (4, 'state', 'State Government', 'Demonstrates state oversight.'),
    (5, 'central', 'Central Ministry', 'Demonstrates national oversight.'),
    (6, 'rr', 'Rehabilitation & Resettlement Authority', 'Demonstrates rehabilitation officer workflows.'),
    (7, 'pia', 'Project Implementing Agency', 'Demonstrates the implementing organization.'),
    (8, 'policy', 'Policy Maker', 'Demonstrates policy reporting.');

INSERT INTO jurisdictions (id, name, code, type, parent_id) VALUES
    (1, 'India', 'IN', 'COUNTRY', NULL),
    (2, 'Madhya Pradesh', 'MP', 'STATE', 1),
    (3, 'Indore Division', 'MP-INDORE-DIV', 'DIVISION', 2),
    (4, 'Ujjain Division', 'MP-UJJAIN-DIV', 'DIVISION', 2),
    (5, 'Indore', 'MP-IND', 'DISTRICT', 3),
    (6, 'Dhar', 'MP-DHAR', 'DISTRICT', 3),
    (7, 'Ujjain', 'MP-UJJ', 'DISTRICT', 4),
    (8, 'Dewas', 'MP-DEWAS', 'DISTRICT', 4),
    (9, 'Mhow', 'MP-IND-MHOW', 'TEHSIL', 5),
    (10, 'Dhar', 'MP-DHAR-DHAR', 'TEHSIL', 6),
    (11, 'Ujjain', 'MP-UJJ-UJJAIN', 'TEHSIL', 7),
    (12, 'Sonkatch', 'MP-DEWAS-SONKATCH', 'TEHSIL', 8),
    (13, 'Narmada Vihar (Demo)', 'MP-IND-MHOW-DEMO', 'VILLAGE', 9),
    (14, 'Vindhya Niketan (Demo)', 'MP-DHAR-DHAR-DEMO', 'VILLAGE', 10),
    (15, 'Shipra Vihar (Demo)', 'MP-UJJ-UJJAIN-DEMO', 'VILLAGE', 11),
    (16, 'Malwa Niketan (Demo)', 'MP-DEWAS-SONKATCH-DEMO', 'VILLAGE', 12);

INSERT INTO users (id, full_name, email, role_id, jurisdiction_id, organization, created_at, updated_at) VALUES
    (1, 'Rajesh Kumar Sharma', 'rajesh.kumar.sharma@example.com', 1, 2, 'National Highways Authority of India (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (2, 'Priya Mishra', 'priya.mishra@example.com', 2, 9, 'District Collectorate, Indore (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (3, 'Ramesh Patel', 'ramesh.patel@example.com', 3, 5, 'District Collectorate, Indore (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (4, 'Sunita Verma', 'sunita.verma@example.com', 4, 2, 'Madhya Pradesh Revenue Department (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (5, 'Vikram Rathore', 'vikram.rathore@example.com', 5, 1, 'Ministry of Rural Development (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (6, 'Neha Gupta', 'neha.gupta@example.com', 6, 7, 'Rehabilitation and Resettlement Authority, Ujjain (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (7, 'Suresh Choudhary', 'suresh.choudhary@example.com', 7, 8, 'Bharat Infrastructure Demo Ltd.', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'),
    (8, 'Kavita Saxena', 'kavita.saxena@example.com', 8, NULL, 'Land Resources Policy Unit (Demo)', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');

ALTER TABLE roles ALTER COLUMN id RESTART WITH 9;
ALTER TABLE jurisdictions ALTER COLUMN id RESTART WITH 17;
ALTER TABLE users ALTER COLUMN id RESTART WITH 9;
