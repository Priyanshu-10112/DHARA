INSERT INTO dhara.document_types(code, display_name, description) VALUES
    ('DETAILED_PROJECT_REPORT', 'Detailed Project Report', 'Compare widening options, service roads and junction improvements for the fictional bypass. The technical baseline covers corridor scope, cost assumptions and expected connectivity benefits.'),
    ('ACQUISITION_PROPOSAL', 'Land Acquisition Proposal', 'Request evaluation of the fictional 125-hectare acquisition envelope. Planning estimates identify 48 parcels and 72 affected families. Consider alternatives before selecting a corridor.'),
    ('ADMINISTRATIVE_APPROVAL', 'Administrative Approval Sample', 'Sample review note recording discussion of the INR 850 crore planning estimate, the proposed scope and follow-up questions. No administrative sanction is represented.'),
    ('LAND_SURVEY_REPORT', 'Preliminary Land Survey Report', 'Illustrative field worksheet for the Depalpur corridor. The fictional Narmada Vihar West survey plan records demonstration marker DEMO-DEP-101 and calls for boundary reconciliation.'),
    ('LAND_OWNERSHIP_RECORD', 'Sample Land Ownership Records', 'Fictional roster for survey references DEMO-DEP-101 and DEMO-DEP-102. Sample entries refer to Household A and Household B. No real land titles or personal identifiers are included.'),
    ('CADASTRAL_MAP', 'Land Parcel Summary', 'Planning summary for 48 estimated land parcels across the fictional corridor. Parcels include agricultural and access-strip examples. This text sample contains no cadastral geometry.'),
    ('SOCIAL_IMPACT_ASSESSMENT', 'Social Impact Assessment Report', 'A fictional assessment identifies access disruptions, livelihood impacts and temporary construction effects. Planning assumes 72 affected families for outreach and mitigation discussion.'),
    ('PUBLIC_HEARING_MINUTES', 'Public Hearing Minutes Sample', 'Sample discussion notes cover access roads, drainage and farm crossings. An illustrative follow-up asks the project team to compare alternatives and record unresolved questions.'),
    ('PRELIMINARY_NOTIFICATION', 'Preliminary Notification Draft', 'Fictional drafting worksheet for an acquisition notice. It lists the project reference and proposed Depalpur corridor only. It records no gazette publication or statutory notice.'),
    ('OBJECTION_HEARING_REPORT', 'Objection Hearing Report Sample', 'Illustrative objections concern irrigation access and a farm crossing. The draft comparison proposes an additional culvert and a revised service-road connection.'),
    ('LAND_MEASUREMENT_REPORT', 'Land Measurement Report Sample', 'Measurement worksheet for the fictional acquisition envelope. The 125-hectare planning total remains subject to survey reconciliation. All parcel identifiers are synthetic.'),
    ('DECLARATION_PUBLICATION_EVIDENCE', 'Declaration Publication Evidence Sample', 'Fictional checklist attachment for review of a draft R&R summary, proposed gazette text and newspaper distribution plan. It does not establish that any publication took place.'),
    ('LAND_VALUATION_REPORT', 'Land Valuation Report Sample', 'Illustrative valuation methodology distinguishes irrigated agricultural land and access strips. It suggests checking comparable transactions. No market-value determination is issued.'),
    ('COMPENSATION_AWARD', 'Compensation Award Draft', 'Fictional structure for an award calculation with demonstration references and review placeholders. It does not determine any compensation, entitlement or claimant payment.'),
    ('PAYMENT_EVIDENCE', 'Simulated Payment Evidence Sample', 'Sample payment reconciliation worksheet. Reference SIM-DEP-PAY-001 and the example status are synthetic. No bank, treasury or beneficiary transfer is represented.'),
    ('REHABILITATION_PLAN', 'Rehabilitation and Resettlement Plan', 'Illustrative outreach and livelihood restoration plan for an estimated 72 affected families. The sequence covers outreach, options review and follow-up. No benefit has been issued.'),
    ('POSSESSION_CERTIFICATE', 'Possession Report Draft', 'Fictional handover checklist covering access, pending questions and proposed implementation boundaries. The sample records no possession, transfer of title or project commencement.'),
    ('ENVIRONMENTAL_CLEARANCE', 'Environmental Clearance', 'Optional synthetic supporting evidence.'),
    ('AUTHORIZATION', 'PIA Authorization', 'Optional synthetic supporting evidence.'),
    ('ID_PROOF', 'Identity Supporting Document', 'Use synthetic information only.'),
    ('OTHER_SUPPORTING_DOCUMENT', 'Other Supporting Document', 'Optional synthetic supporting evidence.');

INSERT INTO dhara.stage_document_requirements(workflow_stage_id,evidence_stage_id,document_type_id,mandatory,verification_required)
SELECT target.id, source.id, category.id, TRUE, TRUE
FROM (VALUES
    ('project_initiation', 'project_initiation', 'DETAILED_PROJECT_REPORT'),
    ('project_initiation', 'project_initiation', 'ACQUISITION_PROPOSAL'),
    ('project_initiation', 'project_initiation', 'ADMINISTRATIVE_APPROVAL'),
    ('land_identification', 'land_identification', 'LAND_SURVEY_REPORT'),
    ('land_identification', 'land_identification', 'LAND_OWNERSHIP_RECORD'),
    ('land_identification', 'land_identification', 'CADASTRAL_MAP'),
    ('sia_public_hearing', 'sia_public_hearing', 'SOCIAL_IMPACT_ASSESSMENT'),
    ('sia_public_hearing', 'sia_public_hearing', 'PUBLIC_HEARING_MINUTES'),
    ('statutory_notifications', 'statutory_notifications', 'PRELIMINARY_NOTIFICATION'),
    ('objections_hearing', 'objections_hearing', 'OBJECTION_HEARING_REPORT'),
    ('declaration_measurement', 'declaration_measurement', 'LAND_MEASUREMENT_REPORT'),
    ('declaration_measurement', 'declaration_measurement', 'DECLARATION_PUBLICATION_EVIDENCE'),
    ('enquiry_valuation', 'enquiry_valuation', 'LAND_VALUATION_REPORT'),
    ('award_compensation', 'award_compensation', 'COMPENSATION_AWARD'),
    ('payment', 'payment', 'PAYMENT_EVIDENCE'),
    ('rr_implementation', 'rr_implementation', 'REHABILITATION_PLAN'),
    ('possession_execution', 'possession_execution', 'POSSESSION_CERTIFICATE'),
    ('possession_execution', 'award_compensation', 'COMPENSATION_AWARD'),
    ('possession_execution', 'payment', 'PAYMENT_EVIDENCE')
) AS fixture(stage_code,evidence_code,type_code)
JOIN dhara.workflow_stages target ON target.code=fixture.stage_code
JOIN dhara.workflow_stages source ON source.code=fixture.evidence_code
JOIN dhara.document_types category ON category.code=fixture.type_code;
