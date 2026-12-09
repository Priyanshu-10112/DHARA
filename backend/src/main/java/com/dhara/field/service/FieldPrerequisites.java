package com.dhara.field.service;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class FieldPrerequisites {
    private final JdbcClient db;
    public FieldPrerequisites(JdbcClient db) { this.db=db; }

    public List<String> pending(long app,String stage) {
        if ("possession_execution".equals(stage)) {
            boolean incomplete=db.sql("""
                    SELECT NOT EXISTS(SELECT 1 FROM dhara.acquisition_boundaries b JOIN dhara.application_land_parcels i ON i.acquisition_boundary_id=b.id
                        WHERE b.active AND b.application_id=:app)
                    OR EXISTS(SELECT 1 FROM dhara.acquisition_boundaries b JOIN dhara.application_land_parcels i ON i.acquisition_boundary_id=b.id
                        WHERE b.active AND b.application_id=:app AND i.affected_area_m2>(
                        SELECT COALESCE(sum(h.area_m2),0) FROM dhara.land_possession_records r
                          JOIN dhara.land_handover_records h ON h.possession_id=r.id
                          WHERE r.impact_id=i.id AND r.status='VERIFIED' AND h.status='CONFIRMED'))
                    """).param("app",app).query(Boolean.class).single();
            return incomplete?List.of("Verify simulated possession and confirm handover of the affected parcel areas."):List.of();
        }
        if (!List.of("land_identification","sia_public_hearing","declaration_measurement","enquiry_valuation","rr_implementation").contains(stage)) {
            return List.of();
        }
        return db.sql("""
                SELECT 'Verify the active field task '|| t.reference || ' (' || k.name || ').'
                FROM dhara.field_tasks t JOIN dhara.field_task_types k ON k.code=t.type_code
                WHERE t.application_id=? AND k.stage_code=? AND t.status NOT IN ('VERIFIED','CANCELLED')
                  AND EXISTS(SELECT 1 FROM dhara.field_task_parcels tp JOIN dhara.application_land_parcels i ON i.id=tp.impact_id
                    JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id WHERE tp.task_id=t.id AND b.active)
                ORDER BY t.id LIMIT 50
                """).params(app,stage).query(String.class).list();
    }
}
