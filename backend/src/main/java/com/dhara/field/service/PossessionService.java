package com.dhara.field.service;

import com.dhara.compensation.service.FinancialContext;
import com.dhara.compensation.service.FinancialPrerequisites;
import com.dhara.document.service.DocumentRequirementService;
import com.dhara.grievance.service.GrievancePrerequisites;
import com.dhara.notice.service.NoticePrerequisites;
import com.dhara.field.dto.FieldRequests.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.dhara.compensation.service.FinancialContext.*;

@Service
public class PossessionService {
    private static final String POSSESSIONS="""
            SELECT r.*,a.case_number,p.id AS parcel_id,p.khasra_number,p.ulpin,i.affected_area_m2,
              u.full_name AS officer,v.full_name AS verifier
            FROM dhara.land_possession_records r JOIN dhara.applications a ON a.id=r.application_id
            JOIN dhara.application_land_parcels i ON i.id=r.impact_id JOIN dhara.land_parcels p ON p.id=i.parcel_id
            JOIN dhara.users u ON u.id=r.actor_id LEFT JOIN dhara.users v ON v.id=r.verified_by
            """;
    private static final String HANDOVERS="""
            SELECT h.*,r.application_id,r.reference AS possession_reference,r.impact_id,r.recorded_area_m2,
                p.khasra_number,u.full_name AS handing_officer,v.full_name AS receiver,w.full_name AS confirmed_name
            FROM dhara.land_handover_records h JOIN dhara.land_possession_records r ON r.id=h.possession_id
            JOIN dhara.application_land_parcels i ON i.id=r.impact_id JOIN dhara.land_parcels p ON p.id=i.parcel_id
            JOIN dhara.users u ON u.id=h.actor_id JOIN dhara.users v ON v.id=h.assigned_receiver
            LEFT JOIN dhara.users w ON w.id=h.confirmed_by
            """;
    private final JdbcClient db;
    private final FinancialContext context;
    private final FieldService field;
    private final FieldCalendar dates;
    private final FinancialPrerequisites financial;
    private final DocumentRequirementService documents;
    private final GrievancePrerequisites grievances;
    private final NoticePrerequisites notices;
    private final FieldReports reports;

    public PossessionService(JdbcClient db,FinancialContext context,FieldService field,FieldCalendar dates,
                             FinancialPrerequisites financial,DocumentRequirementService documents,
                             GrievancePrerequisites grievances,NoticePrerequisites notices,FieldReports reports) {
        this.db=db; this.context=context; this.field=field; this.dates=dates; this.financial=financial; this.documents=documents;
        this.grievances=grievances; this.notices=notices; this.reports=reports;
    }

    public List<Map<String,Object>> possessions(long app) {
        return db.sql(POSSESSIONS+" WHERE r.application_id=? ORDER BY r.id").param(app).query().listOfRows();
    }

    public Map<String,Object> possession(long id) {
        return db.sql(POSSESSIONS+" WHERE r.id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Simulated possession record"));
    }

    public List<Map<String,Object>> handovers(long app) {
        return db.sql(HANDOVERS+" WHERE r.application_id=? ORDER BY h.id").param(app).query().listOfRows();
    }

    public List<Map<String,Object>> myHandovers() {
        return db.sql(HANDOVERS+" WHERE h.assigned_receiver=? ORDER BY h.id").param(context.actor()).query().listOfRows();
    }

    public Map<String,Object> handover(long id) {
        return db.sql(HANDOVERS+" WHERE h.id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Simulated handover"));
    }

    public Map<String,Object> eligibility(long app) {
        var stage=db.sql("""
                SELECT w.status,s.code FROM dhara.workflow_instances w JOIN dhara.workflow_stages s ON s.id=w.current_stage_id
                WHERE w.application_id=?
                """).param(app).query(ROW).optional();
        var reasons=new ArrayList<String>();
        if (stage.isEmpty() || !"ACTIVE".equals(stage.get().get("status")) || !"possession_execution".equals(stage.get().get("code"))) {
            reasons.add("The case must be in active Possession & Project Execution.");
        }
        reasons.addAll(financial.pending(app,"possession_execution"));
        reasons.addAll(financial.pending(app,"rr_implementation"));
        reasons.addAll(documents.pending(app,"possession_execution"));
        reasons.addAll(notices.pending(app,"declaration_measurement"));
        reasons.addAll(grievances.pending(app,"objections_hearing"));
        boolean cleared=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.application_compliance_gates r JOIN dhara.compliance_gates g ON g.id=r.gate_id
                    WHERE r.application_id=? AND g.code='s38' AND r.status='CLEARED')
                """).param(app).query(Boolean.class).single();
        if (!cleared) reasons.add("Clear the existing Possession After Compensation checklist.");
        var parcels=db.sql("""
                SELECT i.id AS impact_id,p.id AS parcel_id,p.khasra_number,p.ulpin,i.affected_area_m2,b.status AS boundary_status,
                  totals.recorded,totals.verified,i.affected_area_m2-totals.recorded AS available,
                  EXISTS(SELECT 1 FROM dhara.compensation_awards a JOIN dhara.compensation_award_items ai ON ai.award_id=a.id
                         JOIN dhara.compensation_beneficiaries cb ON cb.award_item_id=ai.id
                         WHERE a.application_id=i.application_id AND a.status IN ('APPROVED','PARTIALLY_DISBURSED','FULLY_DISBURSED')
                           AND ai.impact_id=i.id AND cb.held) AS held,
                  EXISTS(SELECT 1 FROM dhara.land_possession_records r JOIN dhara.application_land_parcels other ON other.id=r.impact_id
                         WHERE r.status<>'CANCELLED' AND r.impact_id<>i.id AND other.intersection_geometry && i.intersection_geometry
                           AND ST_Intersects(other.intersection_geometry,i.intersection_geometry)
                           AND ST_Area(ST_CollectionExtract(ST_Intersection(other.intersection_geometry,i.intersection_geometry),3)::geography)>0.01) AS overlaps,
                  EXISTS(SELECT 1 FROM dhara.field_tasks t JOIN dhara.field_task_parcels tp ON tp.task_id=t.id
                    JOIN dhara.field_submissions s ON s.task_id=t.id AND s.impact_id=tp.impact_id
                    WHERE tp.impact_id=i.id AND t.type_code='POSSESSION_VERIFICATION' AND s.active AND s.status='VERIFIED') AS parcel_verified
                FROM dhara.application_land_parcels i JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                JOIN dhara.land_parcels p ON p.id=i.parcel_id CROSS JOIN LATERAL (
                    SELECT COALESCE(sum(recorded_area_m2) FILTER(WHERE status<>'CANCELLED'),0) recorded,
                    COALESCE(sum(recorded_area_m2) FILTER(WHERE status='VERIFIED'),0) verified
                    FROM dhara.land_possession_records WHERE impact_id=i.id) totals
                WHERE b.active AND i.application_id=? ORDER BY p.id
                """).param(app).query().listOfRows();
        for (var parcel:parcels) {
            List<String> local=new ArrayList<>();
            if (!"VERIFIED".equals(parcel.get("boundary_status"))) local.add("Verify the active GIS boundary.");
            if (!Boolean.TRUE.equals(parcel.get("parcel_verified"))) local.add("Verify the parcel's possession inspection.");
            if (Boolean.TRUE.equals(parcel.get("held"))) local.add("Resolve the payment hold on this parcel.");
            if (Boolean.TRUE.equals(parcel.get("overlaps"))) local.add("Recorded possession overlaps a different affected geometry.");
            if (decimal(parcel,"available").signum()<=0) local.add("The affected area is already fully reserved or recorded.");
            parcel.put("pending",local);
            parcel.put("eligible",local.isEmpty() && reasons.isEmpty());
        }
        return Map.of("case_prerequisites",List.copyOf(new LinkedHashSet<>(reasons)),"parcels",parcels);
    }

    @Transactional
    public Map<String,Object> record(String reference,Possession request) {
        long app=context.application(reference);
        context.lock(app);
        db.sql("SELECT pg_advisory_xact_lock(1062202601)").query().singleRow();
        return record(app,request,context.actor());
    }

    Map<String,Object> record(long app,Possession request,long actor) {
        long impact=field.impact(app,request.parcelId());
        var previous=db.sql("SELECT * FROM dhara.land_possession_records WHERE application_id=? AND idempotency_key=?")
                .params(app,request.idempotencyKey().strip()).query(ROW).optional();
        if (previous.isPresent()) {
            var existing=previous.get();
            if (integer(existing,"impact_id")!=impact || decimal(existing,"recorded_area_m2").compareTo(request.area())!=0
                    || !request.date().toString().equals(value(existing,"recorded_on")) ||
                    !Objects.equals(request.documentVersionId(),existing.get("document_version_id"))) throw conflict("The possession key already has different details.");
            return possession(integer(existing,"id"));
        }
        if (request.date().isAfter(dates.today())) throw bad("Possession record date cannot be in the future.");
        context.checkEvidence(app,request.documentVersionId());
        var eligibility=eligibility(app);
        var parcel=parcel(eligibility,impact);
        if (!Boolean.TRUE.equals(parcel.get("eligible"))) throw conflict("Simulated possession is ineligible. "+eligibility.get("case_prerequisites")+" "+parcel.get("pending"));
        if (request.area().compareTo(decimal(parcel,"available"))>0) throw conflict("Possession area exceeds the remaining affected area.");
        long id=db.sql("SELECT nextval('dhara.land_possession_records_id_seq')").query(Long.class).single();
        db.sql("""
                INSERT INTO dhara.land_possession_records(id,application_id,impact_id,reference,recorded_area_m2,recorded_on,
                    idempotency_key,actor_id,document_version_id,status,remarks) VALUES (?,?,?,?,?,?,?,?,?,'PENDING_VERIFICATION',?)
                """).params(id,app,impact,field.reference("DEMO-POS",id),request.area(),request.date(),
                request.idempotencyKey(),actor,request.documentVersionId(),request.remarks()).update();
        field.audit(app,"POSSESSION",id,actor,"POSSESSION_RECORDED",null,"PENDING_VERIFICATION",request.remarks());
        return possession(id);
    }

    @Transactional
    public Map<String,Object> decidePossession(long id,Action request,String action) {
        long app=integer(possession(id),"application_id");
        context.lock(app);
        db.sql("SELECT pg_advisory_xact_lock(1062202601)").query().singleRow();
        return decidePossession(id,request,action,context.actor());
    }

    Map<String,Object> decidePossession(long id,Action request,String action,long actor) {
        var row=possession(id);
        version(row,request.version());
        long app=integer(row,"application_id");
        String old=value(row,"status");
        if (!Set.of("PENDING_VERIFICATION","ON_HOLD").contains(old)) throw conflict("Only an unverified possession record can be reviewed.");
        String next=switch (action) {
            case "verify" -> "VERIFIED";
            case "hold" -> "ON_HOLD";
            case "cancel" -> "CANCELLED";
            default -> throw bad("Unsupported possession action.");
        };
        if ("VERIFIED".equals(next)) validateExisting(app,integer(row,"impact_id"));
        else requireRemarks(request.remarks());
        db.sql("UPDATE dhara.land_possession_records SET status=?,verified_by=?,remarks=COALESCE(?,remarks),version=version+1 WHERE id=?")
                .params(next,"VERIFIED".equals(next)?Long.valueOf(actor):null,request.remarks(),id).update();
        field.audit(app,"POSSESSION",id,actor,"POSSESSION_"+next,old,next,request.remarks());
        var updated=possession(id);
        if ("VERIFIED".equals(next)) reports.store(app,"POSSESSION",id,integer(updated,"version"),"Simulated land possession report",updated);
        return updated;
    }

    private void validateExisting(long app,long impact) {
        var check=eligibility(app);
        var item=parcel(check,impact);
        if (!((List<?>)check.get("case_prerequisites")).isEmpty() || !"VERIFIED".equals(item.get("boundary_status"))
                || !Boolean.TRUE.equals(item.get("parcel_verified")) || Boolean.TRUE.equals(item.get("held")) || Boolean.TRUE.equals(item.get("overlaps"))) {
            throw conflict("The case or parcel no longer meets simulated possession requirements.");
        }
    }

    @Transactional
    public Map<String,Object> handover(long id,Handover request) {
        long app=integer(possession(id),"application_id");
        context.lock(app);
        return handover(id,request,context.actor());
    }

    Map<String,Object> handover(long id,Handover request,long actor) {
        var row=possession(id);
        long app=integer(row,"application_id");
        var earlier=db.sql("SELECT * FROM dhara.land_handover_records WHERE possession_id=? AND idempotency_key=?")
                .params(id,request.idempotencyKey().strip()).query(ROW).optional();
        if (earlier.isPresent()) {
            var item=earlier.get();
            if (decimal(item,"area_m2").compareTo(request.area())!=0 || integer(item,"assigned_receiver")!=request.receiverId() ||
                    !request.date().toString().equals(value(item,"handover_on")) ||
                    !Objects.equals(request.documentVersionId(),item.get("document_version_id"))) throw conflict("The handover key already has different details.");
            return handover(integer(item,"id"));
        }
        version(row,request.version());
        if (!"VERIFIED".equals(row.get("status"))) throw conflict("Verify the possession record before preparing a handover.");
        validateExisting(app,integer(row,"impact_id"));
        if (request.date().isAfter(dates.today()) || request.date().toString().compareTo(value(row,"recorded_on"))<0) {
            throw bad("Choose a handover date on or after possession and no later than today.");
        }
        var receiver=db.sql("""
                SELECT COALESCE(NULLIF(u.organization,''),'Demonstration acquisition team') organization
                FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id JOIN dhara.applications a ON a.id=?
                WHERE u.id=? AND u.active AND (r.code='pia' OR u.id=a.applicant_id)
                """).params(app,request.receiverId()).query(String.class).optional()
                .orElseThrow(() -> bad("Select a PIA representative or the case applicant as receiving actor."));
        context.checkEvidence(app,request.documentVersionId());
        BigDecimal already=db.sql("SELECT COALESCE(sum(area_m2),0) FROM dhara.land_handover_records WHERE possession_id=? AND status<>'CANCELLED'")
                .param(id).query(BigDecimal.class).single();
        if (already.add(request.area()).compareTo(decimal(row,"recorded_area_m2"))>0) throw conflict("Handover area exceeds the remaining verified possession area.");
        long entry=db.sql("SELECT nextval('dhara.land_handover_records_id_seq')").query(Long.class).single();
        db.sql("""
                INSERT INTO dhara.land_handover_records(id,possession_id,reference,area_m2,handover_on,idempotency_key,
                    assigned_receiver,receiver_organization,actor_id,document_version_id,status,remarks)
                VALUES(?,?,?,?,?,?,?,?,?,?,'PENDING_CONFIRMATION',?)
                """).params(entry,id,field.reference("DEMO-HND",entry),request.area(),request.date(),request.idempotencyKey(),
                request.receiverId(),receiver,actor,request.documentVersionId(),request.remarks()).update();
        db.sql("UPDATE dhara.land_possession_records SET version=version+1 WHERE id=?").param(id).update();
        field.audit(app,"HANDOVER",entry,actor,"HANDOVER_PREPARED",null,"PENDING_CONFIRMATION",request.remarks());
        return handover(entry);
    }

    @Transactional
    public Map<String,Object> confirm(long id,Action request,boolean cancel) {
        context.lock(integer(handover(id),"application_id"));
        return confirm(id,request,cancel,context.actor());
    }

    Map<String,Object> confirm(long id,Action request,boolean cancel,long actor) {
        var row=handover(id);
        version(row,request.version());
        if (!"PENDING_CONFIRMATION".equals(row.get("status"))) throw conflict("Only a pending simulated handover can be reviewed.");
        long app=integer(row,"application_id");
        if (cancel) requireRemarks(request.remarks());
        else {
            if (actor!=integer(row,"assigned_receiver")) throw bad("Select the recorded receiving demonstration officer to confirm.");
            validateExisting(app,integer(row,"impact_id"));
        }
        String next=cancel?"CANCELLED":"CONFIRMED";
        db.sql("UPDATE dhara.land_handover_records SET status=?,confirmed_by=?,version=version+1,remarks=COALESCE(?,remarks) WHERE id=?")
                .params(next,cancel?null:Long.valueOf(actor),request.remarks(),id).update();
        field.audit(app,"HANDOVER",id,actor,"HANDOVER_"+next,"PENDING_CONFIRMATION",next,request.remarks());
        var updated=handover(id);
        if (!cancel) reports.store(app,"HANDOVER",id,integer(updated,"version"),"Simulated land handover report",updated);
        return updated;
    }

    @SuppressWarnings("unchecked")
    private Map<String,Object> parcel(Map<String,Object> check,long impact) {
        return ((List<Map<String,Object>>)check.get("parcels")).stream().filter(row -> integer(row,"impact_id")==impact)
                .findFirst().orElseThrow(() -> conflict("The possession geometry is no longer an active affected parcel."));
    }
}
