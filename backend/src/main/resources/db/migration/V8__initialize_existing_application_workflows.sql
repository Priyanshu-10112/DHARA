-- Scenario fixture only. The flag does not classify any real jurisdiction.
UPDATE dhara.applications SET scheduled_area = TRUE
WHERE case_number = 'DHARA-MP-2026-000004' AND scheduled_area IS NULL;

INSERT INTO dhara.workflow_instances (application_id, current_stage_id, status, started_at, updated_at)
SELECT a.id, s.id, 'ACTIVE', a.submitted_at, a.submitted_at
FROM dhara.applications a CROSS JOIN dhara.workflow_stages s
WHERE a.status = 'SUBMITTED' AND s.sequence_order = 0;

INSERT INTO dhara.workflow_stage_records (workflow_instance_id, stage_id, status, assigned_user_id, started_at)
SELECT w.id, s.id, CASE WHEN s.id = w.current_stage_id THEN 'ACTIVE' ELSE 'PENDING' END,
       assigned.id, CASE WHEN s.id = w.current_stage_id THEN w.started_at END
FROM dhara.workflow_instances w CROSS JOIN dhara.workflow_stages s
LEFT JOIN LATERAL (
    SELECT u.id FROM dhara.users u JOIN dhara.roles r ON r.id = u.role_id
    WHERE r.code = s.responsible_role_code AND u.active ORDER BY u.id LIMIT 1
) assigned ON TRUE WHERE s.active;

INSERT INTO dhara.application_compliance_gates (application_id, gate_id, status)
SELECT a.id, g.id, CASE WHEN g.scheduled_area_only AND NOT COALESCE(a.scheduled_area, FALSE)
                       THEN 'NOT_APPLICABLE' ELSE 'PENDING' END
FROM dhara.applications a JOIN dhara.workflow_instances w ON w.application_id = a.id
CROSS JOIN dhara.compliance_gates g;

INSERT INTO dhara.application_deposits (application_id, deposit_type, required_amount, status)
SELECT a.id, 'ACQUISITION_COST',
       CASE WHEN a.case_number = 'DHARA-MP-2026-000001' THEN 125000000 ELSE 0 END,
       CASE WHEN a.case_number = 'DHARA-MP-2026-000001' THEN 'PENDING' ELSE 'CLEARED' END
FROM dhara.applications a JOIN dhara.workflow_instances w ON w.application_id = a.id;

INSERT INTO dhara.workflow_history (application_id, workflow_instance_id, actor_id, action,
                                     new_stage_id, new_status, remarks, created_at)
SELECT w.application_id, w.id, COALESCE(h.actor_id, a.applicant_id), 'WORKFLOW_INITIALIZED',
       w.current_stage_id, 'ACTIVE', 'Initialized from the submitted demonstration application.', w.started_at
FROM dhara.workflow_instances w JOIN dhara.applications a ON a.id = w.application_id
LEFT JOIN LATERAL (
    SELECT actor_id FROM dhara.application_history
    WHERE application_id = a.id AND action = 'SUBMITTED' ORDER BY created_at DESC, id DESC LIMIT 1
) h ON TRUE;
