ALTER TABLE dhara.workflow_stages ADD COLUMN default_assignee_id BIGINT REFERENCES dhara.users(id);

-- Fictional team representatives. Reuse existing selectable UI role codes.
INSERT INTO dhara.users(full_name,email,role_id,jurisdiction_id,organization)
SELECT fixture.name, fixture.email, roles.id, fixture.jurisdiction_id, fixture.organization
FROM (VALUES
    ('Amit Singh', 'amit.singh@example.com', 'lao', 5, 'Land Survey Team, Indore (Demo)'),
    ('Pooja Joshi', 'pooja.joshi@example.com', 'rr', 5, 'Social Impact Assessment Team, Indore (Demo)'),
    ('Anil Tiwari', 'anil.tiwari@example.com', 'district', 5, 'Field Valuation Office, Indore (Demo)'),
    ('Kavita Mehta', 'kavita.mehta@example.com', 'state', 2, 'Madhya Pradesh Finance Authority (Demo)')
) AS fixture(name,email,role_code,jurisdiction_id,organization)
JOIN dhara.roles roles ON roles.code=fixture.role_code;

UPDATE dhara.workflow_stages stage
SET default_assignee_id=officer.id, responsible_role_code=officer_role.code
FROM (VALUES
    ('land_identification','amit.singh@example.com'),
    ('sia_public_hearing','pooja.joshi@example.com'),
    ('enquiry_valuation','anil.tiwari@example.com'),
    ('payment','kavita.mehta@example.com')
) AS fixture(stage_code,email)
JOIN dhara.users officer ON officer.email=fixture.email
JOIN dhara.roles officer_role ON officer_role.id=officer.role_id
WHERE stage.code=fixture.stage_code;

UPDATE dhara.workflow_stage_records record
SET assigned_user_id=stage.default_assignee_id
FROM dhara.workflow_stages stage
WHERE stage.id=record.stage_id AND stage.default_assignee_id IS NOT NULL
  AND record.assigned_user_id IS NULL AND record.status IN ('PENDING','ACTIVE');
