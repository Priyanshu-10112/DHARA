INSERT INTO dhara.notice_types(code,name,statutory_reference,stage_id,response_days,hearing_applicable,required_channels)
SELECT seed.code,seed.name,seed.ref,s.id,seed.days,seed.hearing,string_to_array(seed.channels,',')
FROM (VALUES
 ('SIA_NOTIFICATION','Social Impact Assessment Notification','Section 4','sia_public_hearing',NULL,FALSE,''),
 ('PUBLIC_HEARING_NOTICE','Public Hearing Announcement','Section 5','sia_public_hearing',NULL,TRUE,''),
 ('PRELIMINARY_ACQUISITION_NOTIFICATION','Preliminary Acquisition Notification','Section 11','statutory_notifications',30,FALSE,'DEMO_GAZETTE,DHARA_PUBLIC_PORTAL,DEMO_NEWSPAPER_RECORD'),
 ('OBJECTION_SUBMISSION_NOTICE','Objection Submission Information','Section 15','statutory_notifications',30,FALSE,''),
 ('OBJECTION_HEARING_NOTICE','Objection Hearing Announcement','Section 15','objections_hearing',NULL,TRUE,''),
 ('RR_SCHEME_SUMMARY','Rehabilitation and Resettlement Scheme Summary','Section 18','declaration_measurement',NULL,FALSE,'DEMO_GAZETTE,DHARA_PUBLIC_PORTAL'),
 ('ACQUISITION_DECLARATION','Acquisition Declaration','Section 19','declaration_measurement',NULL,FALSE,'DEMO_GAZETTE,DHARA_PUBLIC_PORTAL,DEMO_NEWSPAPER_RECORD'),
 ('INTERESTED_PERSONS_NOTICE','Notice to Interested Persons','Section 21','enquiry_valuation',NULL,TRUE,''),
 ('COMPENSATION_AWARD_INFORMATION','Compensation Award Information','Section 23','award_compensation',NULL,FALSE,''),
 ('RR_AWARD_INFORMATION','Rehabilitation and Resettlement Award Information','Section 31','award_compensation',NULL,FALSE,''),
 ('POSSESSION_COMMUNICATION','Possession-related Communication','Section 38','possession_execution',NULL,FALSE,''),
 ('GENERAL_PUBLIC_NOTICE','General Public Notice',NULL,'project_initiation',NULL,FALSE,'')
) AS seed(code,name,ref,stage,days,hearing,channels)
JOIN dhara.workflow_stages s ON s.code=seed.stage;

INSERT INTO dhara.notice_templates(type_code,version,content)
SELECT code,1,
       '{{category}} for {{project}} (case {{case}}), proposed by {{organization}}. ' ||
       'This fictional record concerns {{location}}. {{description}}' || E'\n\n' ||
       'Workflow stage: {{stage}}. Responsible demonstration officer: {{officer}}.' || E'\n' ||
       'Issue date: {{date}}. Notice reference: {{reference}}.' || E'\n' ||
       '{{hearing}} {{deadline}}'
FROM dhara.notice_types;

CREATE VIEW dhara.notice_case_context AS
SELECT a.id,a.case_number,a.project_name,a.applicant_organization,a.description,a.village,
       a.proposed_land_area,a.area_unit,a.public_hearing_date,a.applicant_id,
       geo.tehsil,geo.district,geo.state
FROM dhara.applications a
LEFT JOIN LATERAL (
    WITH RECURSIVE path AS (
        SELECT j.* FROM dhara.jurisdictions j WHERE j.id=a.jurisdiction_id
        UNION ALL SELECT j.* FROM dhara.jurisdictions j JOIN path ON j.id=path.parent_id
    )
    SELECT max(name) FILTER (WHERE type='TEHSIL') AS tehsil,
           max(name) FILTER (WHERE type='DISTRICT') AS district,
           max(name) FILTER (WHERE type='STATE') AS state FROM path
) geo ON TRUE WHERE a.status='SUBMITTED';
