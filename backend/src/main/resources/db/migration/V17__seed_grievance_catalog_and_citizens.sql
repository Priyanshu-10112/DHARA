INSERT INTO dhara.roles(code,display_name,description)
VALUES('citizen','Citizen / Affected Landowner','Fictional landowner and grievance demonstration role.');

INSERT INTO dhara.users(full_name,email,role_id,jurisdiction_id,organization)
SELECT fixture.name,fixture.email,r.id,j.id,'Depalpur demonstration community'
FROM (VALUES
    ('Meera Solanki','meera.solanki@example.com'),
    ('Harish Parmar','harish.parmar@example.com'),
    ('Savitri Pawar','savitri.pawar@example.com'),
    ('Vijay Rathore','vijay.rathore@example.com'),
    ('Nirmala Chouhan','nirmala.chouhan@example.com')
) fixture(name,email)
JOIN dhara.land_owners o ON o.full_name=fixture.name AND o.village_name='Narmada Vihar West (Demo)'
CROSS JOIN dhara.roles r CROSS JOIN dhara.jurisdictions j
WHERE r.code='citizen' AND j.code='MP-IND-DEPALPUR-GIS-DEMO';

INSERT INTO dhara.grievance_landowner_users(user_id,land_owner_id)
SELECT u.id,o.id FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id
JOIN dhara.land_owners o ON o.full_name=u.full_name AND o.village_name='Narmada Vihar West (Demo)'
WHERE r.code='citizen';

INSERT INTO dhara.grievance_categories(code,name,default_priority,response_days,officer_role) VALUES
 ('LAND_OWNERSHIP_DISPUTE','Land ownership dispute','HIGH',7,'lao'),
 ('LAND_MEASUREMENT_DISPUTE','Land measurement dispute','HIGH',7,'lao'),
 ('ACQUISITION_BOUNDARY_OBJECTION','Acquisition boundary objection','HIGH',7,'lao'),
 ('COMPENSATION_DISPUTE','Compensation dispute','HIGH',7,'district'),
 ('REHABILITATION_GRIEVANCE','Rehabilitation grievance','MEDIUM',7,'rr'),
 ('NOTICE_RELATED_GRIEVANCE','Notice-related grievance','MEDIUM',7,'district'),
 ('ENVIRONMENTAL_CONCERN','Environmental concern','HIGH',5,'district'),
 ('PROCEDURAL_GRIEVANCE','Procedural grievance','MEDIUM',7,'lao'),
 ('PAYMENT_GRIEVANCE','Payment grievance','HIGH',5,'state'),
 ('AGRICULTURAL_ACCESS_CONCERN','Agricultural access concern','MEDIUM',7,'lao'),
 ('OTHER','Other administrative grievance','LOW',10,'district');
