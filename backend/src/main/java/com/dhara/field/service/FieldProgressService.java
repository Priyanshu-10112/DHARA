package com.dhara.field.service;

import com.dhara.compensation.service.FinancialContext;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import static com.dhara.compensation.service.FinancialContext.*;

@Service
public class FieldProgressService {
    private final JdbcClient db;
    private final FieldCalendar dates;
    private final PossessionService possession;
    private final ObjectMapper mapper;

    public FieldProgressService(JdbcClient db,FieldCalendar dates,PossessionService possession,ObjectMapper mapper) {
        this.db=db; this.dates=dates; this.possession=possession; this.mapper=mapper;
    }

    public Map<String,Object> progress(long app) {
        var groups=db.sql("""
                SELECT t.type_code,k.name,COUNT(DISTINCT tp.impact_id) applicable,
                  COUNT(DISTINCT tp.impact_id) FILTER (WHERE t.progress=100 OR EXISTS (
                     SELECT 1 FROM dhara.daily_progress_items d JOIN dhara.field_submissions s ON s.id=d.report_id
                     WHERE s.task_id=t.id AND s.active AND s.status IN ('SUBMITTED','VERIFIED') AND d.impact_id=tp.impact_id AND d.progress=100)) reported,
                  COUNT(DISTINCT tp.impact_id) FILTER (WHERE t.status='VERIFIED'
                     OR EXISTS (SELECT 1 FROM dhara.field_submissions s WHERE s.task_id=t.id AND s.active AND s.status='VERIFIED'
                       AND s.kind='INSPECTION' AND s.impact_id=tp.impact_id)
                     OR EXISTS (SELECT 1 FROM dhara.daily_progress_items d JOIN dhara.field_submissions s ON s.id=d.report_id
                     WHERE s.task_id=t.id AND s.active AND s.status='VERIFIED' AND d.impact_id=tp.impact_id AND d.progress=100)) verified
                FROM dhara.field_tasks t JOIN dhara.field_task_types k ON k.code=t.type_code
                JOIN dhara.field_task_parcels tp ON tp.task_id=t.id
                JOIN dhara.application_land_parcels i ON i.id=tp.impact_id JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                WHERE t.application_id=? AND b.active AND t.status<>'CANCELLED' GROUP BY t.type_code,k.name ORDER BY t.type_code
                """).param(app).query().listOfRows();
        for (var group:groups) {
            group.put("reported_percent",percent(integer(group,"reported"),integer(group,"applicable")));
            group.put("verified_percent",percent(integer(group,"verified"),integer(group,"applicable")));
        }
        var summary=new LinkedHashMap<>(db.sql("""
                SELECT COUNT(DISTINCT i.parcel_id) AS affected_parcels,COALESCE(sum(i.affected_area_m2),0) affected_area_m2
                FROM dhara.application_land_parcels i JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                WHERE i.application_id=? AND b.active
                """).param(app).query().singleRow());
        summary.putAll(db.sql("""
                SELECT COUNT(*) AS tasks,COUNT(*) FILTER(WHERE status NOT IN ('VERIFIED','CANCELLED')) pending_tasks,
                  COUNT(*) FILTER(WHERE planned_date<:today AND status NOT IN ('VERIFIED','CANCELLED')) overdue_tasks,
                  (SELECT COUNT(*) FROM dhara.field_issues i WHERE i.application_id=:app AND i.status NOT IN ('RESOLVED','CLOSED')) open_issues,
                  (SELECT COUNT(*) FROM dhara.field_submissions s JOIN dhara.field_tasks t ON t.id=s.task_id
                   WHERE t.application_id=:app AND s.active AND s.kind='INSPECTION' AND s.status='VERIFIED') verified_inspections,
                  (SELECT COUNT(*) FROM dhara.field_submissions s JOIN dhara.field_tasks t ON t.id=s.task_id
                   WHERE t.application_id=:app AND s.active AND s.kind='INSPECTION' AND s.status='SUBMITTED') pending_inspections
                FROM dhara.field_tasks t WHERE t.application_id=:app
                """).param("today",dates.today()).param("app",app).query().singleRow());
        summary.putAll(db.sql("""
                SELECT COALESCE(sum(r.recorded_area_m2) FILTER(WHERE r.status<>'CANCELLED'),0) recorded_possession_m2,
                   COALESCE(sum(r.recorded_area_m2) FILTER(WHERE r.status='VERIFIED'),0) verified_possession_m2,
                   COALESCE(sum(h.total),0) confirmed_handover_m2
                FROM dhara.land_possession_records r JOIN dhara.application_land_parcels i ON i.id=r.impact_id
                JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                LEFT JOIN LATERAL (
                    SELECT sum(area_m2) total FROM dhara.land_handover_records h WHERE h.possession_id=r.id AND h.status='CONFIRMED'
                ) h ON TRUE WHERE r.application_id=? AND b.active
                """).param(app).query().singleRow());
        @SuppressWarnings("unchecked")
        var parcels=(List<Map<String,Object>>)possession.eligibility(app).get("parcels");
        summary.put("eligible_possession_m2",parcels.stream().filter(row -> Boolean.TRUE.equals(row.get("eligible")))
                .map(row -> decimal(row,"available")).reduce(BigDecimal.ZERO,BigDecimal::add));
        summary.put("activities",groups);
        return summary;
    }

    public JsonNode map(long app) {
        String geojson=db.sql("""
                WITH features AS (
                    SELECT jsonb_build_object('type','Feature','geometry',ST_AsGeoJSON(s.point)::jsonb,'properties',
                        jsonb_build_object('kind','INSPECTION','id',s.id,'reference',s.reference,'status',s.status,'date',s.observed_on,
                          'officer',u.full_name,'category',t.type_code,'taskId',t.id,'spatialResult',s.spatial_result)) feature
                    FROM dhara.field_submissions s JOIN dhara.field_tasks t ON t.id=s.task_id JOIN dhara.users u ON u.id=s.officer_id
                    WHERE t.application_id=:app AND s.kind='INSPECTION' AND s.active
                    UNION ALL
                    SELECT jsonb_build_object('type','Feature','geometry',ST_AsGeoJSON(ST_PointOnSurface(i.intersection_geometry))::jsonb,
                        'properties',jsonb_build_object('kind','ISSUE','id',f.id,'reference',f.reference,'status',f.status,
                         'title',f.title,'taskId',f.task_id,'category',f.category))
                    FROM dhara.field_issues f JOIN dhara.application_land_parcels i ON i.id=f.impact_id WHERE f.application_id=:app
                    UNION ALL
                    SELECT jsonb_build_object('type','Feature','geometry',ST_AsGeoJSON(i.intersection_geometry)::jsonb,'properties',
                        jsonb_build_object('kind','POSSESSION','id',i.id,'reference',max(p.khasra_number),
                          'status',CASE WHEN bool_or(h.status='CONFIRMED') THEN 'HANDOVER_RECORDED'
                            WHEN bool_or(r.status='VERIFIED') THEN 'VERIFIED' ELSE 'PENDING_VERIFICATION' END))
                    FROM dhara.land_possession_records r JOIN dhara.application_land_parcels i ON i.id=r.impact_id
                    JOIN dhara.land_parcels p ON p.id=i.parcel_id LEFT JOIN dhara.land_handover_records h ON h.possession_id=r.id
                    JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                    WHERE r.application_id=:app AND r.status<>'CANCELLED' AND b.active GROUP BY i.id
                )
                SELECT jsonb_build_object('type','FeatureCollection','features',COALESCE(jsonb_agg(feature),'[]'::jsonb))::text
                FROM (SELECT feature FROM features ORDER BY feature->'properties'->>'kind',feature->'properties'->>'id' LIMIT 1000) bounded
                """).param("app",app).query(String.class).single();
        try { return mapper.readTree(geojson); }
        catch (com.fasterxml.jackson.core.JsonProcessingException exception) { throw new IllegalStateException("Could not serialize field map.",exception); }
    }

    static BigDecimal percent(long count,long total) {
        return total==0?BigDecimal.ZERO:BigDecimal.valueOf(count).multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(total),2,RoundingMode.HALF_UP).min(BigDecimal.valueOf(100));
    }
}
