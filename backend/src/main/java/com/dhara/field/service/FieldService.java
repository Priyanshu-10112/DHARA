package com.dhara.field.service;

import com.dhara.compensation.service.FinancialContext;
import com.dhara.document.storage.FileStorageService;
import com.dhara.field.dto.FieldRequests.*;
import com.dhara.user.context.DemoUserContext;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import static com.dhara.compensation.service.FinancialContext.*;

@Service
public class FieldService {
    private static final Set<String> TERMINAL=Set.of("VERIFIED","CANCELLED");
    private static final String TASK="""
            SELECT t.*,a.case_number,a.project_name,k.name AS type_name,k.stage_code,
                u.full_name AS assigned_officer,s.full_name AS supervisor,
                (t.planned_date<:today AND t.status NOT IN ('VERIFIED','CANCELLED')) overdue
            FROM dhara.field_tasks t JOIN dhara.applications a ON a.id=t.application_id JOIN dhara.field_task_types k ON k.code=t.type_code
            LEFT JOIN dhara.users u ON u.id=t.assigned_officer_id JOIN dhara.users s ON s.id=t.supervisor_id
            """;
    private static final String SUBMISSION="""
            SELECT s.id,s.task_id,t.application_id,a.case_number,t.reference AS task_reference,t.type_code,s.reference,s.kind,
                s.active,s.replaces_id,s.officer_id,u.full_name AS officer,s.observed_on,s.impact_id,p.id AS parcel_id,p.khasra_number,p.ulpin,
                ST_X(s.point) longitude,ST_Y(s.point) latitude,s.accuracy_metres,s.captured_at,s.location_source,s.spatial_result,
                s.distance_metres,s.observations,s.findings,s.corrective_action,s.planned,s.pending,s.challenges,s.next_plan,
                s.status,s.remarks,s.version,s.verified_by,s.updated_at
            FROM dhara.field_submissions s JOIN dhara.field_tasks t ON t.id=s.task_id JOIN dhara.applications a ON a.id=t.application_id
            JOIN dhara.users u ON u.id=s.officer_id LEFT JOIN dhara.application_land_parcels i ON i.id=s.impact_id
            LEFT JOIN dhara.land_parcels p ON p.id=i.parcel_id
            """;
    private final JdbcClient db;
    private final FinancialContext context;
    private final DemoUserContext actors;
    private final FieldCalendar dates;
    private final FileStorageService storage;
    private final FieldReports reports;
    private final BigDecimal tolerance;

    public FieldService(JdbcClient db,FinancialContext context,DemoUserContext actors,FieldCalendar dates,
                        FileStorageService storage,FieldReports reports,@Value("${dhara.field.spatial-tolerance-metres:30}") BigDecimal tolerance) {
        if (tolerance.signum()<0) throw new IllegalArgumentException("Field tolerance cannot be negative.");
        this.db=db; this.context=context; this.actors=actors; this.dates=dates; this.storage=storage; this.reports=reports; this.tolerance=tolerance;
    }

    public List<Map<String,Object>> types() {
        return db.sql("SELECT * FROM dhara.field_task_types ORDER BY stage_code,code").query().listOfRows();
    }

    public List<Map<String,Object>> officers() {
        return db.sql("""
                SELECT u.id,u.full_name AS name,r.code AS role FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id
                WHERE u.active AND r.code IN ('lao','district','rr','pia','state') ORDER BY u.full_name
                """).query().listOfRows();
    }

    public List<Map<String,Object>> tasks(String application,String scope,String status,String type,int page,int size) {
        Long app=application==null?null:Long.valueOf(context.application(application));
        Long actor="CASE".equals(scope)?null:Long.valueOf(context.actor());
        return db.sql(TASK+"""
                WHERE (CAST(:app AS bigint) IS NULL OR t.application_id=:app)
                  AND (:scope<>'MINE' OR t.assigned_officer_id=:actor)
                  AND (:scope<>'REVIEW' OR (t.supervisor_id=:actor AND (t.status='PENDING_VERIFICATION'
                    OR EXISTS(SELECT 1 FROM dhara.field_submissions s WHERE s.task_id=t.id AND s.active AND s.status='SUBMITTED'))))
                  AND (:status='' OR t.status=:status) AND (:type='' OR t.type_code=:type)
                ORDER BY (t.status='VERIFIED' OR t.status='CANCELLED'),t.planned_date,t.id LIMIT :limit OFFSET :offset
                """).param("today",dates.today()).param("app",app).param("actor",actor).param("scope",scope)
                .param("status",empty(status)).param("type",empty(type)).param("limit",size).param("offset",(long)page*size)
                .query().listOfRows();
    }

    public Map<String,Object> task(long id) {
        var row=db.sql(TASK+" WHERE t.id=:id").param("today",dates.today()).param("id",id)
                .query(ROW).optional().orElseThrow(() -> missing("Field task"));
        row.put("parcels",db.sql("""
                SELECT p.id,p.khasra_number,p.ulpin,i.affected_area_m2
                FROM dhara.field_task_parcels tp JOIN dhara.application_land_parcels i ON i.id=tp.impact_id
                JOIN dhara.land_parcels p ON p.id=i.parcel_id WHERE tp.task_id=? ORDER BY p.id
                """).param(id).query().listOfRows());
        return row;
    }

    public List<Map<String,Object>> assignments(long task) {
        task(task);
        return db.sql("""
                SELECT h.*,u.full_name officer,p.full_name previous_name,a.full_name recorded_by
                FROM dhara.field_task_assignments h JOIN dhara.users u ON u.id=h.officer_id
                JOIN dhara.users a ON a.id=h.actor_id LEFT JOIN dhara.users p ON p.id=h.previous_officer
                WHERE task_id=? ORDER BY h.id
                """).param(task).query().listOfRows();
    }

    @Transactional
    public Map<String,Object> create(String reference,Task request) {
        long app=context.application(reference);
        context.lock(app);
        return create(app,request,context.actor(),null);
    }

    Map<String,Object> create(long app,Task request,long actor,String seed) {
        if (seed==null && request.plannedDate().isBefore(dates.today())) throw bad("Select today or a future task completion date.");
        var type=db.sql("SELECT * FROM dhara.field_task_types WHERE code=?").param(request.typeCode())
                .query(ROW).optional().orElseThrow(() -> missing("Field task category"));
        var parcels=new LinkedHashSet<>(request.parcelIds()==null?List.<Long>of():request.parcelIds());
        if (Boolean.TRUE.equals(type.get("inspection_required")) && parcels.isEmpty()) throw bad("Select affected parcels for this field task.");
        Long assigned=request.officerId()==null?findOfficer(app,value(type,"officer_role"),value(type,"stage_code")):request.officerId();
        if (assigned!=null) validateOfficer(assigned);
        Long supervisor=findOfficer(app,"district","statutory_notifications");
        if (supervisor==null) supervisor=actor;
        long id=next("field_tasks");
        String status=assigned==null?"CREATED":"ASSIGNED";
        db.sql("""
                INSERT INTO dhara.field_tasks(id,application_id,reference,type_code,title,description,assigned_officer_id,supervisor_id,
                    created_by,planned_date,priority,status,seed_key) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
                """).params(id,app,reference("FLD",id),request.typeCode(),request.title().strip(),request.description().strip(),
                assigned,supervisor,actor,request.plannedDate(),request.priority().name(),status,seed).update();
        for (Long parcel:parcels) db.sql("INSERT INTO dhara.field_task_parcels(task_id,impact_id) VALUES (?,?)")
                .params(id,impact(app,parcel)).update();
        if (assigned!=null) assignment(id,null,assigned,actor,"Initial demonstration field assignment.");
        audit(app,"TASK",id,actor,"TASK_CREATED",null,status,null);
        return task(id);
    }

    Long findOfficer(long app,String role,String stage) {
        return db.sql("""
                WITH RECURSIVE path AS (
                    SELECT j.id,j.parent_id,0 AS distance FROM dhara.applications a JOIN dhara.jurisdictions j ON j.id=a.jurisdiction_id WHERE a.id=?
                    UNION ALL SELECT j.id,j.parent_id,path.distance+1 FROM dhara.jurisdictions j JOIN path ON j.id=path.parent_id)
                SELECT u.id FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id LEFT JOIN path ON path.id=u.jurisdiction_id
                WHERE r.code=? AND u.active AND path.id IS NOT NULL
                ORDER BY EXISTS(SELECT 1 FROM dhara.workflow_instances w JOIN dhara.workflow_stage_records sr ON sr.workflow_instance_id=w.id
                  JOIN dhara.workflow_stages st ON st.id=sr.stage_id WHERE w.application_id=? AND sr.assigned_user_id=u.id AND st.code=?) DESC,
                  path.distance,u.id LIMIT 1
                """).params(app,role,app,stage).query(Long.class).optional().orElse(null);
    }

    @Transactional
    public Map<String,Object> assign(long id,Assign request,boolean reassign) {
        var row=lockTask(id,request.version());
        String old=value(row,"status");
        if (TERMINAL.contains(old) || "PENDING_VERIFICATION".equals(old)) throw conflict("A task under verification or closed cannot be assigned.");
        Long previous=(Long)row.get("assigned_officer_id");
        if (reassign!=(previous!=null) || Objects.equals(previous,request.officerId())) throw conflict("Choose the appropriate action and a different officer.");
        validateOfficer(request.officerId());
        long actor=context.actor();
        db.sql("UPDATE dhara.field_tasks SET assigned_officer_id=? WHERE id=?").params(request.officerId(),id).update();
        assignment(id,previous,request.officerId(),actor,request.remarks());
        return changeTask(row,actor,reassign?"TASK_REASSIGNED":"TASK_ASSIGNED","CREATED".equals(old)?"ASSIGNED":old,request.remarks());
    }

    private void assignment(long id,Long previous,long officer,long actor,String remarks) {
        db.sql("INSERT INTO dhara.field_task_assignments(task_id,previous_officer,officer_id,actor_id,remarks) VALUES (?,?,?,?,?)")
                .params(id,previous,officer,actor,remarks).update();
    }

    @Transactional
    public Map<String,Object> act(long id,Action request,String action) {
        return act(lockTask(id,request.version()),request,action,context.actor());
    }

    Map<String,Object> act(Map<String,Object> row,Action request,String action,long actor) {
        String old=value(row,"status");
        long id=integer(row,"id");
        String next=switch (action) {
            case "start" -> state(old,"IN_PROGRESS","ASSIGNED");
            case "hold" -> state(old,"ON_HOLD","ASSIGNED","IN_PROGRESS");
            case "reopen" -> state(old,"IN_PROGRESS","ON_HOLD","REJECTED");
            case "submit" -> {
                state(old,"PENDING_VERIFICATION","IN_PROGRESS");
                if (integer(row,"progress")!=100) throw conflict("Record 100 percent completion before submitting the task.");
                yield "PENDING_VERIFICATION";
            }
            case "verify" -> {
                state(old,"VERIFIED","PENDING_VERIFICATION");
                var type=db.sql("SELECT * FROM dhara.field_task_types WHERE code=?").param(row.get("type_code")).query().singleRow();
                if (Boolean.TRUE.equals(type.get("inspection_required")) && !db.sql("""
                        SELECT NOT EXISTS(SELECT 1 FROM dhara.field_task_parcels p WHERE p.task_id=?
                          AND NOT EXISTS(SELECT 1 FROM dhara.field_submissions s WHERE s.task_id=p.task_id AND s.impact_id=p.impact_id
                            AND s.kind='INSPECTION' AND s.status='VERIFIED' AND s.active AND s.spatial_result IN ('WITHIN','NEAR')))
                        """).param(id).query(Boolean.class).single()) throw conflict("Verify an in-range inspection for each required task parcel.");
                if (Boolean.TRUE.equals(type.get("evidence_required")) && !hasEvidence(id,null)) throw conflict("Attach field evidence before verification.");
                yield "VERIFIED";
            }
            case "reject" -> state(old,"REJECTED","PENDING_VERIFICATION");
            case "cancel" -> state(old,"CANCELLED","CREATED","ASSIGNED","IN_PROGRESS","ON_HOLD","REJECTED");
            default -> throw bad("Unsupported task action.");
        };
        if (Set.of("reject","reopen","cancel","hold").contains(action)) requireRemarks(request.remarks());
        return changeTask(row,actor,"TASK_"+action.toUpperCase(Locale.ROOT),next,request.remarks());
    }

    @Transactional
    public Map<String,Object> progress(long id,Progress progress) {
        return progress(lockTask(id,progress.version()),progress,context.actor());
    }

    Map<String,Object> progress(Map<String,Object> row,Progress progress,long actor) {
        long id=integer(row,"id");
        state(value(row,"status"),"IN_PROGRESS","IN_PROGRESS");
        if (integer(row,"progress")>progress.progress() && (progress.remarks()==null || progress.remarks().isBlank())) {
            throw bad("Explain why recorded progress is being reduced.");
        }
        db.sql("UPDATE dhara.field_tasks SET progress=? WHERE id=?").params(progress.progress(),id).update();
        return changeTask(row,actor,"PROGRESS_RECORDED","IN_PROGRESS",progress.progress()+"% "+empty(progress.remarks()));
    }

    private Map<String,Object> changeTask(Map<String,Object> row,long actor,String action,String next,String remarks) {
        long id=integer(row,"id");
        db.sql("UPDATE dhara.field_tasks SET status=?,version=version+1,updated_at=now() WHERE id=?").params(next,id).update();
        audit(integer(row,"application_id"),"TASK",id,actor,action,value(row,"status"),next,remarks);
        return task(id);
    }

    Map<String,Object> lockTask(long id,long expected) {
        context.lock(integer(task(id),"application_id"));
        var row=task(id);
        version(row,expected);
        return row;
    }

    public Map<String,Object> submission(long id,String kind) {
        var row=db.sql(SUBMISSION+" WHERE s.id=? AND s.kind=?").params(id,kind).query(ROW).optional().orElseThrow(() -> missing("Field submission"));
        if ("DAILY".equals(kind)) row.put("items",db.sql("""
                SELECT p.id AS parcel_id,p.khasra_number,p.ulpin,d.progress,d.measurement
                FROM dhara.daily_progress_items d JOIN dhara.application_land_parcels i ON i.id=d.impact_id
                JOIN dhara.land_parcels p ON p.id=i.parcel_id WHERE d.report_id=? ORDER BY p.id
                """).param(id).query().listOfRows());
        return row;
    }

    public List<Map<String,Object>> submissions(Long task,String reference,String kind,boolean mine,LocalDate from,LocalDate to,int page,int size) {
        if (from!=null && to!=null && from.isAfter(to)) throw bad("Enter a valid report date range.");
        Long app=reference==null?null:Long.valueOf(context.application(reference));
        Long actor=mine?Long.valueOf(context.actor()):null;
        return db.sql(SUBMISSION+"""
                WHERE s.kind=:kind AND (CAST(:task AS bigint) IS NULL OR s.task_id=:task)
                  AND (CAST(:app AS bigint) IS NULL OR t.application_id=:app)
                  AND (CAST(:actor AS bigint) IS NULL OR s.officer_id=:actor)
                  AND (CAST(:from AS date) IS NULL OR s.observed_on>=:from)
                  AND (CAST(:to AS date) IS NULL OR s.observed_on<=:to)
                ORDER BY s.observed_on DESC,s.id DESC LIMIT :limit OFFSET :offset
                """).param("kind",kind).param("task",task).param("app",app).param("actor",actor).param("from",from).param("to",to)
                .param("limit",size).param("offset",(long)page*size).query().listOfRows();
    }

    @Transactional
    public Map<String,Object> inspect(long task,Inspection request) {
        return inspect(lockTask(task,request.version()),request,context.actor());
    }

    Map<String,Object> inspect(Map<String,Object> task,Inspection request,long actor) {
        requireOpen(task);
        validateDate(request.date());
        Point point=request.location();
        if (point.capturedAt()!=null && point.capturedAt().isAfter(dates.now())) throw bad("Capture timestamp cannot be in the future.");
        long app=integer(task,"application_id");
        long impact=taskImpact(task,request.parcelId());
        long taskId=integer(task,"id");
        reviseSubmission(taskId,"INSPECTION",request.replacesId(),actor);
        long id=next("field_submissions");
        db.sql("""
                WITH shape AS (SELECT ST_SetSRID(ST_MakePoint(?,?),4326) AS location),
                spatial AS (SELECT location,ST_Covers(i.intersection_geometry,location) inside,
                    ST_Distance(i.intersection_geometry::geography,location::geography) distance
                    FROM shape JOIN dhara.application_land_parcels i ON i.id=?)
                INSERT INTO dhara.field_submissions(id,task_id,reference,kind,replaces_id,officer_id,impact_id,observed_on,point,
                    accuracy_metres,captured_at,location_source,spatial_result,distance_metres,observations,findings,corrective_action,status)
                SELECT ?,?,?,'INSPECTION',?,?,?,?,location,?,?,?,
                    CASE WHEN inside THEN 'WITHIN' WHEN distance<=? THEN 'NEAR' ELSE 'OUTSIDE' END,distance,?,?,?,'DRAFT' FROM spatial
                """).params(point.longitude(),point.latitude(),impact,id,taskId,reference("INSP",id),request.replacesId(),actor,impact,
                request.date(),point.accuracyMetres(),point.capturedAt(),point.source().name(),tolerance,
                request.observations(),request.findings(),request.correctiveAction()).update();
        audit(app,"INSPECTION",id,actor,request.replacesId()==null?"INSPECTION_DRAFTED":"INSPECTION_REVISED",null,"DRAFT",null);
        return submission(id,"INSPECTION");
    }

    @Transactional
    public Map<String,Object> daily(long task,Daily request) {
        return daily(lockTask(task,request.version()),request,context.actor());
    }

    Map<String,Object> daily(Map<String,Object> task,Daily request,long actor) {
        requireOpen(task);
        validateDate(request.date());
        long taskId=integer(task,"id"), app=integer(task,"application_id");
        reviseSubmission(taskId,"DAILY",request.replacesId(),actor);
        long id=next("field_submissions");
        int inserted=db.sql("""
                INSERT INTO dhara.field_submissions(id,task_id,reference,kind,replaces_id,officer_id,observed_on,observations,
                    planned,pending,challenges,next_plan,status) VALUES (?,?,?,'DAILY',?,?,?,?,?,?,?,?,'DRAFT')
                ON CONFLICT(task_id,officer_id,observed_on) WHERE active AND kind='DAILY' DO NOTHING
                """).params(id,taskId,reference("DPR",id),request.replacesId(),actor,request.date(),request.completed(),request.planned(),
                request.pending(),request.challenges(),request.nextPlan()).update();
        if (inserted==0) throw conflict("One active daily report is allowed per task, officer and reporting date.");
        var seen=new HashSet<Long>();
        for (var item:request.items()==null?List.<DailyItem>of():request.items()) {
            if (!seen.add(item.parcelId())) throw bad("Use each parcel once in the daily report.");
            db.sql("INSERT INTO dhara.daily_progress_items(report_id,impact_id,progress,measurement) VALUES (?,?,?,?)")
                    .params(id,taskImpact(task,item.parcelId()),item.progress(),item.measurement()).update();
        }
        audit(app,"DAILY",id,actor,request.replacesId()==null?"DAILY_DRAFTED":"DAILY_REVISED",null,"DRAFT",null);
        return submission(id,"DAILY");
    }

    private void reviseSubmission(long task,String kind,Long replaces,long actor) {
        if (replaces==null) return;
        var old=submission(replaces,kind);
        if (integer(old,"task_id")!=task || integer(old,"officer_id")!=actor || !Boolean.TRUE.equals(old.get("active"))
                || !Set.of("REJECTED","DRAFT").contains(value(old,"status"))) throw conflict("Select your active draft or rejected submission for correction.");
        db.sql("UPDATE dhara.field_submissions SET active=false,version=version+1 WHERE id=?").param(replaces).update();
    }

    @Transactional
    public Map<String,Object> review(long id,String kind,String action,Action request) {
        var original=submission(id,kind);
        context.lock(integer(original,"application_id"));
        var current=submission(id,kind);
        version(current,request.version());
        return review(current,kind,action,request,context.actor());
    }

    Map<String,Object> review(Map<String,Object> row,String kind,String action,Action request,long actor) {
        if (!Boolean.TRUE.equals(row.get("active"))) throw conflict("This field submission was superseded.");
        String old=value(row,"status");
        String next=switch (action) {
            case "submit" -> state(old,"SUBMITTED","DRAFT");
            case "verify" -> state(old,"VERIFIED","SUBMITTED");
            case "reject" -> state(old,"REJECTED","SUBMITTED");
            default -> throw bad("Unsupported review action.");
        };
        long id=integer(row,"id"),task=integer(row,"task_id"),app=integer(row,"application_id");
        if ("REJECTED".equals(next)) requireRemarks(request.remarks());
        if ("VERIFIED".equals(next)) {
            if ("OUTSIDE".equals(row.get("spatial_result"))) throw conflict("Outside-parcel coordinates require a correction before verification.");
            if (!hasEvidence(task,id)) throw conflict("Attach photographic or supporting evidence before verification.");
            if ("DAILY".equals(kind) && ((List<?>)row.get("items")).isEmpty()) throw conflict("Record at least one parcel progress item before verification.");
        }
        db.sql("""
                UPDATE dhara.field_submissions SET status=?,remarks=?,verified_by=?,version=version+1,updated_at=now() WHERE id=?
                """).params(next,request.remarks(),"VERIFIED".equals(next)?Long.valueOf(actor):null,id).update();
        audit(app,kind,id,actor,kind+"_"+next,old,next,request.remarks());
        var updated=submission(id,kind);
        if ("VERIFIED".equals(next)) {
            var snapshot=new LinkedHashMap<>(updated);
            snapshot.put("evidence",evidence(task,id));
            reports.store(app,kind,id,integer(updated,"version"),kind.equals("DAILY")?"Daily progress report":"Field inspection report",snapshot);
        }
        return updated;
    }

    private boolean hasEvidence(long task,Long id) {
        return db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.field_evidence e WHERE e.task_id=:task AND e.issue_id IS NULL
                    AND (CAST(:id AS bigint) IS NULL OR e.submission_id IS NULL OR e.submission_id IN (
                        WITH RECURSIVE parents AS (
                            SELECT id,replaces_id FROM dhara.field_submissions WHERE id=:id
                            UNION ALL SELECT s.id,s.replaces_id FROM dhara.field_submissions s JOIN parents p ON s.id=p.replaces_id
                        ) SELECT id FROM parents)))
                """).param("task",task).param("id",id).query(Boolean.class).single();
    }

    public List<Map<String,Object>> evidence(long task,Long submission) {
        return db.sql("""
                SELECT e.id,e.task_id,e.submission_id,e.issue_id,e.category,e.caption,e.document_version_id,e.captured_at,e.location_source,
                  ST_X(e.point) longitude,ST_Y(e.point) latitude,
                  COALESCE(e.filename,v.original_file_name) filename,COALESCE(e.mime_type,v.content_type) mime_type,
                  COALESCE(e.checksum,v.sha256_checksum) checksum,COALESCE(e.byte_count,v.file_size) byte_count
                FROM dhara.field_evidence e LEFT JOIN dhara.document_versions v ON v.id=e.document_version_id
                WHERE e.task_id=:task AND (CAST(:submission AS bigint) IS NULL OR e.submission_id IS NULL OR e.submission_id IN (
                    WITH RECURSIVE parents AS (
                        SELECT id,replaces_id FROM dhara.field_submissions WHERE id=:submission
                        UNION ALL SELECT s.id,s.replaces_id FROM dhara.field_submissions s JOIN parents p ON s.id=p.replaces_id
                    ) SELECT id FROM parents))
                ORDER BY e.id
                """).param("task",task).param("submission",submission).query().listOfRows();
    }

    public FieldReports.File file(long id) {
        var row=db.sql("""
                SELECT COALESCE(e.storage_key,v.storage_key) storage_key,COALESCE(e.filename,v.original_file_name) filename,
                    COALESCE(e.mime_type,v.content_type) mime_type FROM dhara.field_evidence e
                    LEFT JOIN dhara.document_versions v ON v.id=e.document_version_id WHERE e.id=?
                """).param(id).query(ROW).optional().orElseThrow(() -> missing("Field evidence"));
        return new FieldReports.File(storage.load(value(row,"storage_key")),value(row,"filename"),value(row,"mime_type"));
    }

    @Transactional
    public Map<String,Object> upload(long entity,String kind,long expected,MultipartFile file,String category,String caption,Point point) {
        var origin=lockEvidence(entity,kind,expected);
        long actor=context.actor();
        try {
            return storeEvidence(origin,kind,storage.validate(file.getOriginalFilename(),file.getInputStream()),category,caption,point,actor);
        } catch (IOException exception) {
            throw bad("The evidence file could not be read.");
        }
    }

    @Transactional
    public Map<String,Object> link(long entity,String kind,EvidenceLink request) {
        var row=lockEvidence(entity,kind,request.version());
        long app=integer(row,"application_id"),actor=context.actor();
        context.checkEvidence(app,request.documentVersionId());
        long task="TASK".equals(kind)?entity:integer(row,"task_id");
        if (db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.field_evidence WHERE task_id=? AND submission_id IS NOT DISTINCT FROM CAST(? AS bigint)
                    AND issue_id IS NOT DISTINCT FROM CAST(? AS bigint) AND document_version_id=?)
                """).params(task,Set.of("INSPECTION","DAILY").contains(kind)?Long.valueOf(entity):null,
                "ISSUE".equals(kind)?Long.valueOf(entity):null,request.documentVersionId()).query(Boolean.class).single()) {
            throw conflict("This document version is already linked.");
        }
        long evidence=saveEvidence(task,kind,entity,request.documentVersionId(),null,null,request.category(),request.caption(),null,actor);
        audit(app,kind,entity,actor,"EVIDENCE_LINKED",value(row,"status"),value(row,"status"),request.caption());
        return evidence(task,null).stream().filter(item -> integer(item,"id")==evidence).findFirst().orElseThrow();
    }

    private Map<String,Object> lockEvidence(long entity,String kind,long expected) {
        Map<String,Object> row=switch (kind) {
            case "TASK" -> lockTask(entity,expected);
            case "ISSUE" -> lockIssue(entity,expected);
            default -> {
                var initial=submission(entity,kind);
                context.lock(integer(initial,"application_id"));
                var current=submission(entity,kind);
                version(current,expected);
                if (!Boolean.TRUE.equals(current.get("active"))) throw conflict("Evidence cannot be attached to a superseded submission.");
                yield current;
            }
        };
        requireOpen(row);
        if ("ISSUE".equals(kind) && row.get("task_id")==null) throw bad("Link a field task before adding evidence to this issue.");
        if ("CLOSED".equals(row.get("status"))) throw conflict("Evidence cannot be attached to a closed issue.");
        return row;
    }

    Map<String,Object> storeEvidence(Map<String,Object> origin,String kind,FileStorageService.ValidatedFile file,
                                     String category,String caption,Point point,long actor) {
        long entity=integer(origin,"id"),app=integer(origin,"application_id"),task="TASK".equals(kind)?entity:integer(origin,"task_id");
        if (point!=null && point.capturedAt()!=null && point.capturedAt().isAfter(dates.now())) throw bad("Evidence capture time cannot be in the future.");
        if (empty(category).isBlank() || category.length()>48 || empty(caption).isBlank() || caption.length()>400) {
            throw bad("Provide a short evidence category and caption.");
        }
        String key="%d/%d/v1-%s.%s".formatted(app,task,UUID.randomUUID(),file.extension());
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int result) {
                if (result==STATUS_ROLLED_BACK) {
                    try { storage.remove(key); }
                    catch (RuntimeException failure) { org.slf4j.LoggerFactory.getLogger(FieldService.class).error("Could not clean up field evidence.",failure); }
                }
            }
        });
        storage.store(key,file);
        long evidence=saveEvidence(task,kind,entity,null,key,file,category,caption,point,actor);
        audit(app,kind,entity,actor,"EVIDENCE_UPLOADED",value(origin,"status"),value(origin,"status"),caption);
        return evidence(task,null).stream().filter(item -> integer(item,"id")==evidence).findFirst().orElseThrow();
    }

    private long saveEvidence(long task,String kind,long entity,Long document,String key,FileStorageService.ValidatedFile file,
                              String category,String caption,Point point,long actor) {
        return db.sql("""
                INSERT INTO dhara.field_evidence(task_id,submission_id,issue_id,document_version_id,storage_key,filename,mime_type,
                    checksum,byte_count,category,caption,captured_at,point,location_source,actor_id)
                VALUES(:task,:submission,:issue,:document,:key,:file,:mime,:checksum,:bytes,:category,:caption,:captured,
                    CASE WHEN CAST(:longitude AS numeric) IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint(:longitude,:latitude),4326) END,
                    :source,:actor) RETURNING id
                """).param("task",task).param("submission",Set.of("INSPECTION","DAILY").contains(kind)?Long.valueOf(entity):null)
                .param("issue","ISSUE".equals(kind)?Long.valueOf(entity):null).param("document",document).param("key",key)
                .param("file",file==null?null:file.filename()).param("mime",file==null?null:file.contentType())
                .param("checksum",file==null?null:file.checksum()).param("bytes",file==null?null:Integer.valueOf(file.bytes().length))
                .param("category",category).param("caption",caption).param("captured",point==null?null:point.capturedAt())
                .param("longitude",point==null?null:point.longitude()).param("latitude",point==null?null:point.latitude())
                .param("source",point==null?null:point.source().name()).param("actor",actor).query(Long.class).single();
    }

    public List<Map<String,Object>> issues(String reference,boolean overdue,int page,int size) {
        Long app=reference==null?null:Long.valueOf(context.application(reference));
        return db.sql("""
                SELECT i.*,a.case_number,p.khasra_number,p.id AS parcel_id,u.full_name AS assigned_officer,
                    (i.due_date<:today AND i.status NOT IN ('RESOLVED','CLOSED')) AS overdue
                FROM dhara.field_issues i JOIN dhara.applications a ON a.id=i.application_id
                LEFT JOIN dhara.application_land_parcels impact ON impact.id=i.impact_id LEFT JOIN dhara.land_parcels p ON p.id=impact.parcel_id
                LEFT JOIN dhara.users u ON u.id=i.assigned_officer_id
                WHERE (CAST(:app AS bigint) IS NULL OR i.application_id=:app) AND (NOT :overdue OR (i.due_date<:today AND i.status NOT IN ('RESOLVED','CLOSED')))
                ORDER BY i.due_date,i.id LIMIT :limit OFFSET :offset
                """).param("app",app).param("today",dates.today()).param("overdue",overdue).param("limit",size)
                .param("offset",(long)page*size).query().listOfRows();
    }

    public Map<String,Object> issue(long id) {
        return db.sql("SELECT * FROM dhara.field_issues WHERE id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Field issue"));
    }

    @Transactional
    public Map<String,Object> issue(String reference,Issue request) {
        long app=context.application(reference);
        context.lock(app);
        return createIssue(app,request,context.actor(),null);
    }

    Map<String,Object> createIssue(long app,Issue request,long actor,String seed) {
        if (seed==null && request.dueDate().isBefore(dates.today())) throw bad("Select today or a future field issue due date.");
        if (request.taskId()!=null && integer(task(request.taskId()),"application_id")!=app) throw bad("Select a task on this application.");
        if (request.grievanceId()!=null && !db.sql("SELECT EXISTS(SELECT 1 FROM dhara.grievances WHERE id=? AND application_id=?)")
                .params(request.grievanceId(),app).query(Boolean.class).single()) throw bad("Select a grievance on this application.");
        Long impact=request.parcelId()==null?null:Long.valueOf(request.taskId()==null?impact(app,request.parcelId()):taskImpact(task(request.taskId()),request.parcelId()));
        long id=next("field_issues");
        db.sql("""
                INSERT INTO dhara.field_issues(id,application_id,reference,impact_id,task_id,grievance_id,category,title,description,priority,
                    status,due_date,actor_id,seed_key) VALUES(?,?,?,?,?,?,?,?,?,?,'OPEN',?,?,?)
                """).params(id,app,reference("FSI",id),impact,request.taskId(),request.grievanceId(),request.category().name(),
                request.title(),request.description(),request.priority().name(),request.dueDate(),actor,seed).update();
        audit(app,"ISSUE",id,actor,"ISSUE_REPORTED",null,"OPEN",null);
        return issue(id);
    }

    @Transactional
    public Map<String,Object> assignIssue(long id,Assign request) {
        var row=lockIssue(id,request.version());
        String old=value(row,"status");
        state(old,"ASSIGNED","OPEN","ASSIGNED","UNDER_REVIEW");
        validateOfficer(request.officerId());
        db.sql("UPDATE dhara.field_issues SET assigned_officer_id=?,status='ASSIGNED',version=version+1 WHERE id=?")
                .params(request.officerId(),id).update();
        audit(integer(row,"application_id"),"ISSUE",id,context.actor(),"ISSUE_ASSIGNED",old,"ASSIGNED",request.remarks());
        return issue(id);
    }

    @Transactional
    public Map<String,Object> decideIssue(long id,String action,Action request) {
        var row=lockIssue(id,request.version());
        String old=value(row,"status"),next=switch (action) {
            case "review" -> state(old,"UNDER_REVIEW","ASSIGNED");
            case "resolve" -> state(old,"RESOLVED","OPEN","ASSIGNED","UNDER_REVIEW");
            case "close" -> state(old,"CLOSED","RESOLVED");
            default -> throw bad("Unsupported field issue action.");
        };
        if ("resolve".equals(action)) requireRemarks(request.remarks());
        db.sql("UPDATE dhara.field_issues SET status=?,resolution=COALESCE(?,resolution),version=version+1 WHERE id=?")
                .params(next,"resolve".equals(action)?request.remarks():null,id).update();
        audit(integer(row,"application_id"),"ISSUE",id,context.actor(),"ISSUE_"+next,old,next,request.remarks());
        var updated=issue(id);
        if ("resolve".equals(action)) reports.store(integer(row,"application_id"),"ISSUE",id,integer(updated,"version"),
                "Field issue resolution report",updated);
        return updated;
    }

    private Map<String,Object> lockIssue(long id,long expected) {
        context.lock(integer(issue(id),"application_id"));
        var row=issue(id);
        version(row,expected);
        return row;
    }

    public List<Map<String,Object>> history(long app,int page,int size) {
        return db.sql("""
                SELECT h.*,u.full_name AS actor FROM dhara.field_activity_logs h JOIN dhara.users u ON u.id=h.actor_id
                WHERE h.application_id=? ORDER BY h.id DESC LIMIT ? OFFSET ?
                """).params(app,size,(long)page*size).query().listOfRows();
    }

    public long impact(long app,long parcel) {
        return db.sql("""
                SELECT i.id FROM dhara.application_land_parcels i JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                WHERE b.active AND i.application_id=? AND i.parcel_id=?
                """).params(app,parcel).query(Long.class).optional().orElseThrow(() -> bad("Select a parcel on the active acquisition boundary."));
    }

    private long taskImpact(Map<String,Object> task,long parcel) {
        long target=impact(integer(task,"application_id"),parcel);
        if (!db.sql("SELECT EXISTS(SELECT 1 FROM dhara.field_task_parcels WHERE task_id=? AND impact_id=?)")
                .params(task.get("id"),target).query(Boolean.class).single()) throw bad("Select a parcel assigned to this task.");
        return target;
    }

    void validateOfficer(long officer) {
        if (!db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id WHERE u.id=? AND u.active
                  AND r.code IN ('lao','district','rr','pia','state'))
                """).param(officer).query(Boolean.class).single()) throw bad("Select an eligible demonstration officer.");
    }

    private void validateDate(LocalDate date) {
        if (date.isAfter(dates.today())) throw bad("Observation date cannot be in the future.");
    }

    private void requireOpen(Map<String,Object> row) {
        if (TERMINAL.contains(row.get("status"))) throw conflict("This record is closed or verified.");
    }

    private static String state(String old,String next,String... allowed) {
        if (!List.of(allowed).contains(old)) throw conflict("This action is unavailable in the current field status.");
        return next;
    }

    public void audit(long app,String kind,long id,long actor,String action,String old,String next,String remarks) {
        db.sql("""
                INSERT INTO dhara.field_activity_logs(application_id,entity_kind,entity_id,actor_id,action,previous_status,new_status,remarks)
                VALUES (?,?,?,?,?,?,?,?)
                """).params(app,kind,id,actor,action,old,next,remarks).update();
    }

    long next(String table) {
        return switch (table) {
            case "field_tasks" -> db.sql("SELECT nextval('dhara.field_tasks_id_seq')").query(Long.class).single();
            case "field_submissions" -> db.sql("SELECT nextval('dhara.field_submissions_id_seq')").query(Long.class).single();
            case "field_issues" -> db.sql("SELECT nextval('dhara.field_issues_id_seq')").query(Long.class).single();
            default -> throw new IllegalArgumentException("Unsupported field sequence.");
        };
    }
    String reference(String prefix,long id) { return "DHARA-%s-%d-%06d".formatted(prefix,dates.today().getYear(),id); }
    private static String empty(String value) { return value==null?"":value.strip(); }
}
