package com.dhara.grievance.service;

import com.dhara.application.service.ApplicationService;
import com.dhara.common.exception.*;
import com.dhara.document.storage.FileStorageService;
import com.dhara.grievance.dto.GrievanceDto.*;
import com.dhara.user.context.DemoUserContext;
import com.dhara.workflow.repository.WorkflowInstanceRepository;
import java.io.IOException;
import java.time.*;
import java.util.*;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.ColumnMapRowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Service
public class GrievanceService {
    private static final ColumnMapRowMapper ROW=new ColumnMapRowMapper();
    private static final Set<String> FINAL=Set.of("RESOLVED","REJECTED","CLOSED");
    private static final Set<String> REVIEW=Set.of("UNDER_REVIEW","HEARING_COMPLETED");
    private static final String OFFICER_ROLES="'lao','district','rr','state','central'";
    private static final String REGISTER="""
            SELECT g.id,g.reference,g.application_id,g.complainant_id,g.notice_id,g.notice_version,g.objection_deadline,
                   g.late_objection,g.review_cycle,g.parcel_id,g.boundary_id,g.affected_area_m2,g.land_owner_id,
                   g.title,g.description,g.requested_resolution,g.grievance_type,g.category_code,c.name AS category,g.priority,
                   g.status,g.assigned_officer_id,officer.full_name AS assigned_officer,g.jurisdiction_id,
                   g.submitted_at,g.acknowledged_at,g.first_response_at,g.acknowledgement_due_at,g.response_due_at,
                   g.resolution_due_at,g.resolved_at,g.updated_at,g.version,a.case_number,a.project_name,
                   p.khasra_number,p.ulpin,p.village_name,n.reference AS notice_reference, n.status AS notice_status,
                   COALESCE(g.grievance_type='ACQUISITION_OBJECTION' AND n.status IN ('WITHDRAWN','SUPERSEDED')
                     AND g.status NOT IN ('RESOLVED','REJECTED','CLOSED'),false) AS notice_review_required,
                   due.target AS next_due_at,
            """+GrievanceDeadlineService.DEADLINE+"""
             AS deadline_status
            FROM dhara.grievances g JOIN dhara.grievance_categories c ON c.code=g.category_code
            JOIN dhara.applications a ON a.id=g.application_id
            LEFT JOIN dhara.users officer ON officer.id=g.assigned_officer_id
            LEFT JOIN dhara.land_parcels p ON p.id=g.parcel_id
            LEFT JOIN dhara.notices n ON n.id=g.notice_id
            """+GrievanceDeadlineService.TARGET;

    private final JdbcClient db;
    private final ApplicationService applications;
    private final WorkflowInstanceRepository workflows;
    private final DemoUserContext users;
    private final FileStorageService storage;
    private final GrievanceDeadlineService dates;
    private final GrievancePrerequisites prerequisites;

    public GrievanceService(JdbcClient db,ApplicationService applications,WorkflowInstanceRepository workflows,
                            DemoUserContext users,FileStorageService storage,GrievanceDeadlineService dates,
                            GrievancePrerequisites prerequisites) {
        this.db=db;
        this.applications=applications;
        this.workflows=workflows;
        this.users=users;
        this.storage=storage;
        this.dates=dates;
        this.prerequisites=prerequisites;
    }

    public List<Map<String,Object>> categories() {
        return db.sql("SELECT code,name,default_priority,response_days,officer_role FROM dhara.grievance_categories WHERE active ORDER BY name")
                .query().listOfRows();
    }

    public List<Map<String,Object>> officers() {
        return db.sql("""
                SELECT u.id,u.full_name AS name,r.code AS role,j.name AS jurisdiction
                FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id LEFT JOIN dhara.jurisdictions j ON j.id=u.jurisdiction_id
                WHERE u.active AND r.code IN ("""+OFFICER_ROLES+") ORDER BY u.full_name").query().listOfRows();
    }

    public Map<String,Object> get(String id) {
        var sql=REGISTER+(id.matches("[0-9]{1,18}") ? " WHERE g.id=:id" : " WHERE g.reference=:reference");
        var query=timed(sql);
        if (id.matches("[0-9]{1,18}")) query.param("id",Long.parseLong(id));
        else query.param("reference",id.toUpperCase(Locale.ROOT));
        return query.query(ROW).optional().orElseThrow(this::missing);
    }

    public Map<String,Object> track(String reference) {
        return db.sql("""
                SELECT reference,status,submitted_at,updated_at
                FROM dhara.grievances WHERE reference=?
                """).param(reference.strip().toUpperCase(Locale.ROOT)).query(ROW).optional().orElseThrow(this::missing);
    }

    public Map<String,Object> list(Filter filter,String scope,String application) {
        String caseReference=application!=null?application:empty(filter.applicationReference());
        Long caseId=caseReference.isEmpty()?null:Long.valueOf(applications.resolveId(caseReference));
        Long actor=Set.of("MY","ASSIGNED").contains(scope)?users.requireUser().id():null;
        if (filter.from()!=null && filter.to()!=null && filter.from().isAfter(filter.to())) {
            throw new InvalidRequestException("Enter a valid submission date range.");
        }
        String select="WITH register AS ("+REGISTER+"""
             WHERE (CAST(:app AS bigint) IS NULL OR g.application_id=:app)
               AND (:scope<>'MY' OR g.complainant_id=:actor)
               AND (:scope<>'ASSIGNED' OR (g.assigned_officer_id=:actor AND g.status NOT IN ('RESOLVED','REJECTED','CLOSED')))
               AND (:search='' OR position(lower(:search) in lower(concat_ws(' ',g.reference,g.title,a.project_name,a.case_number,p.khasra_number,p.ulpin)))>0)
               AND (:category='' OR g.category_code=:category)
               AND (:type='' OR g.grievance_type=:type)
               AND (:status='' OR g.status=:status)
               AND (:priority='' OR g.priority=:priority)
               AND (CAST(:officer AS bigint) IS NULL OR g.assigned_officer_id=:officer)
               AND (CAST(:jurisdiction AS bigint) IS NULL OR g.jurisdiction_id=:jurisdiction)
               AND (CAST(:start AS timestamptz) IS NULL OR g.submitted_at>=:start)
               AND (CAST(:end AS timestamptz) IS NULL OR g.submitted_at<:end))
            """;
        String where=" FROM register WHERE (:deadline='' OR deadline_status=:deadline) AND (:scope<>'OVERDUE' OR deadline_status='OVERDUE')";
        var params=new HashMap<String,Object>();
        params.put("now",dates.now()); params.put("soon",dates.now().plusDays(2));
        params.put("app",caseId); params.put("actor",actor); params.put("scope",scope);
        params.put("search",empty(filter.search())); params.put("category",empty(filter.category()));
        params.put("type",empty(filter.type())); params.put("status",empty(filter.status()));
        params.put("priority",empty(filter.priority())); params.put("officer",filter.assignedOfficerId());
        params.put("jurisdiction",filter.jurisdictionId());
        params.put("start",startOfDay(filter.from())); params.put("end",startOfDay(filter.to()==null?null:filter.to().plusDays(1)));
        params.put("deadline",empty(filter.deadlineStatus()));
        long total=db.sql(select+"SELECT count(*)"+where).params(params).query(Long.class).single();
        int page=filter.page()==null?0:filter.page();
        int size=filter.size()==null?20:filter.size();
        params.put("limit",size); params.put("offset",page*size);
        var order="oldest".equals(filter.sort())?"submitted_at ASC,id ASC":"submitted_at DESC,id DESC";
        var items=db.sql(select+"SELECT *"+where+" ORDER BY "+order+" LIMIT :limit OFFSET :offset").params(params).query().listOfRows();
        return Map.of("items",items,"page",page,"size",size,"total",total);
    }

    public Map<String,Object> summary(String reference) {
        long app=applications.resolveId(reference);
        var stats=timed("""
                SELECT count(*) AS total,count(*) FILTER(WHERE g.status NOT IN ('RESOLVED','REJECTED','CLOSED')) AS open,
                  count(*) FILTER(WHERE g.status='RESOLVED' OR (g.status='CLOSED' AND EXISTS (
                    SELECT 1 FROM dhara.grievance_resolutions r WHERE r.grievance_id=g.id AND r.review_cycle=g.review_cycle AND r.outcome<>'REJECTED'))) AS resolved,
                  count(*) FILTER(WHERE g.grievance_type='ACQUISITION_OBJECTION') AS formal_objections,
                  count(*) FILTER(WHERE g.status='HEARING_SCHEDULED') AS pending_hearings,
                  count(*) FILTER(WHERE (
                """+GrievanceDeadlineService.DEADLINE+"""
                )='OVERDUE') AS overdue
                FROM dhara.grievances g
                """+GrievanceDeadlineService.TARGET+" WHERE g.application_id=:app")
                .param("app",app).query().singleRow();
        var instance=workflows.findByApplicationId(app);
        var stage=instance.map(value -> value.getCurrentStage().getCode()).orElse("");
        stats.put("pending_prerequisites",prerequisites.pending(app,stage));
        return stats;
    }

    private JdbcClient.StatementSpec timed(String sql) {
        var now=dates.now();
        return db.sql(sql).param("now",now).param("soon",now.plusDays(2));
    }

    private OffsetDateTime startOfDay(LocalDate date) {
        return date==null?null:date.atStartOfDay(GrievanceDeadlineService.ZONE).toOffsetDateTime();
    }

    @Transactional
    public Map<String,Object> register(Registration request) {
        var citizen=users.requireUser();
        if (!"citizen".equals(citizen.role())) throw new InvalidRequestException("Select a demonstration citizen to register a grievance.");
        return create(request,citizen.id(),dates.now(),null);
    }

    private Map<String,Object> create(Registration request,long actor,OffsetDateTime submitted,String seed) {
        long app=applications.resolveId(request.applicationReference());
        var workflow=workflows.findForChange(app).orElseThrow(() -> new InvalidRequestException("Choose a submitted acquisition case."));
        var category=db.sql("""
                SELECT * FROM dhara.grievance_categories WHERE active AND code=?
                """).param(request.categoryCode()).query(ROW).optional()
                .orElseThrow(() -> new InvalidRequestException("Choose a supported grievance category."));
        Long jurisdiction=db.sql("SELECT jurisdiction_id FROM dhara.applications WHERE id=?").param(app).query(Long.class).single();
        Long owner=null;
        Object area=null;
        Object boundary=null;
        if (request.parcelId()!=null) {
            var parcel=db.sql("""
                    SELECT impact.affected_area_m2,b.id AS boundary_id,owners.land_owner_id
                    FROM dhara.land_parcels p
                    LEFT JOIN dhara.acquisition_boundaries b ON b.active AND b.application_id=?
                    LEFT JOIN dhara.application_land_parcels impact ON impact.parcel_id=p.id AND impact.acquisition_boundary_id=b.id
                    LEFT JOIN LATERAL (
                      SELECT po.land_owner_id FROM dhara.parcel_ownerships po JOIN dhara.grievance_landowner_users c ON c.land_owner_id=po.land_owner_id
                      WHERE c.user_id=? AND po.parcel_id=p.id
                    ) owners ON TRUE WHERE p.id=?
                    """).params(app,actor,request.parcelId()).query(ROW).optional()
                    .orElseThrow(() -> new ResourceNotFoundException("Land parcel not found."));
            area=parcel.get("affected_area_m2");
            if (area==null) throw new InvalidRequestException("Select a parcel affected by the current case boundary.");
            boundary=parcel.get("boundary_id");
            owner=(Long)parcel.get("land_owner_id");
        }
        Integer noticeVersion=null;
        LocalDate objectionDeadline=null;
        boolean formal=request.type()==Kind.ACQUISITION_OBJECTION;
        if (formal && request.noticeId()==null) throw new InvalidRequestException("A formal objection requires an eligible published notice.");
        if (request.noticeId()!=null) {
            var notice=db.sql("""
                    SELECT n.application_id,n.status,n.current_version,p.effective_date,p.objection_deadline
                    FROM dhara.notices n LEFT JOIN dhara.notice_publications p
                    ON p.notice_id=n.id AND p.version=n.current_version AND p.channel='DHARA_PUBLIC_PORTAL' WHERE n.id=?
                    """).param(request.noticeId()).query(ROW).optional()
                    .orElseThrow(() -> new ResourceNotFoundException("Notice not found."));
            if (number(notice,"application_id")!=app) throw new InvalidRequestException("Select a notice from this acquisition case.");
            if (formal || seed==null) {
                if (!"PUBLISHED".equals(notice.get("status")) || notice.get("effective_date")==null
                    || date(notice,"effective_date").isAfter(submitted.toLocalDate())) {
                    throw new InvalidRequestException("Select an effective published demonstration notice.");
                }
            }
            noticeVersion=Math.toIntExact(number(notice,"current_version"));
            if (formal) {
                if (notice.get("objection_deadline")==null) throw new InvalidRequestException("This notice does not have an objection submission deadline.");
                objectionDeadline=date(notice,"objection_deadline");
            }
        }
        boolean late=objectionDeadline!=null && submitted.toLocalDate().isAfter(objectionDeadline);
        Long officer=chooseOfficer(app,jurisdiction,formal?"lao":value(category,"officer_role"));
        long id=db.sql("SELECT nextval('dhara.grievances_id_seq')").query(Long.class).single();
        String reference="DHARA-%s-%d-%06d".formatted(formal?"OBJ":"GRV",submitted.getYear(),id);
        db.sql("""
                INSERT INTO dhara.grievances(id,reference,application_id,complainant_id,jurisdiction_id,land_owner_id,parcel_id,boundary_id,
                  affected_area_m2,notice_id,notice_version,objection_deadline,late_objection,category_code,grievance_type,title,description,
                  requested_resolution,priority,status,assigned_officer_id,submitted_at,acknowledgement_due_at,response_due_at,resolution_due_at,seed_key)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'SUBMITTED',?,?,?,?,?,?)
                """).params(id,reference,app,actor,jurisdiction,owner,request.parcelId(),boundary,area,request.noticeId(),noticeVersion,
                objectionDeadline,late,request.categoryCode(),request.type().name(),request.title().strip(),request.description().strip(),
                request.requestedResolution().strip(),category.get("default_priority"),officer,submitted,dates.acknowledgementDue(submitted),
                submitted.plusDays(number(category,"response_days")),dates.resolutionDue(submitted),seed).update();
        log(id,actor,late?"LATE_OBJECTION_RECORDED":"SUBMITTED",null,"SUBMITTED",
                late?"Received after the demonstration deadline. Officer review is required.":null);
        if (officer!=null) saveAssignment(id,null,officer,actor,"Initial assignment by jurisdiction and category.");
        else log(id,actor,"UNASSIGNED","SUBMITTED","SUBMITTED","No eligible demonstration officer in the case jurisdiction.");
        if (formal && !"objections_hearing".equals(workflow.getCurrentStage().getCode())) {
            log(id,actor,"OBJECTION_RECORDED","SUBMITTED","SUBMITTED","Formal hearing is available at the Objections & Hearing workflow stage.");
        }
        return get(Long.toString(id));
    }

    private Long chooseOfficer(long app,long jurisdiction,String role) {
        return db.sql("""
                WITH RECURSIVE path AS (
                  SELECT j.id,j.parent_id,0 AS distance FROM dhara.jurisdictions j WHERE j.id=?
                  UNION ALL SELECT j.id,j.parent_id,path.distance+1 FROM dhara.jurisdictions j JOIN path ON j.id=path.parent_id
                )
                SELECT u.id FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id
                LEFT JOIN path ON path.id=u.jurisdiction_id
                WHERE u.active AND r.code=? AND path.id IS NOT NULL
                ORDER BY EXISTS(SELECT 1 FROM dhara.workflow_instances w JOIN dhara.workflow_stage_records sr ON sr.workflow_instance_id=w.id
                     WHERE w.application_id=? AND sr.assigned_user_id=u.id AND sr.status='ACTIVE') DESC,
                  path.distance,u.id LIMIT 1
                """).params(jurisdiction,role,app).query(Long.class).optional().orElse(null);
    }

    @Transactional
    public Map<String,Object> assign(String reference,Assignment request,boolean reassign) {
        long actor=users.requireUser().id();
        var g=lock(reference,request.version());
        return assign(g,request,actor,reassign);
    }

    private Map<String,Object> assign(Map<String,Object> g,Assignment request,long actor,boolean reassign) {
        requireOpen(g);
        long id=number(g,"id");
        Long previous=(Long)g.get("assigned_officer_id");
        if ((previous!=null)!=reassign) throw conflict("Choose initial assignment or reassignment to match the current record.");
        requireOfficer(request.officerId());
        if (Objects.equals(previous,request.officerId())) throw conflict("Select a different officer.");
        String old=value(g,"status");
        String next=Set.of("ACKNOWLEDGED","ASSIGNED","REOPENED").contains(old)?"ASSIGNED":old;
        db.sql("""
                UPDATE dhara.grievances SET assigned_officer_id=?,priority=COALESCE(?,priority) WHERE id=?
                """).params(request.officerId(),request.priority()==null?null:request.priority().name(),id).update();
        saveAssignment(id,previous,request.officerId(),actor,request.remarks());
        return transition(g,actor,reassign?"REASSIGNED":"ASSIGNED",next,request.remarks());
    }

    @Transactional
    public Map<String,Object> act(String reference,Action request,String action) {
        return act(lock(reference,request.version()),request,action,users.requireUser().id());
    }

    private Map<String,Object> act(Map<String,Object> g,Action request,String action,long actor) {
        long id=number(g,"id");
        String status=value(g,"status");
        String remarks=request.remarks();
        String next=switch (action) {
            case "ACKNOWLEDGED" -> {
                requireStatus(status,"SUBMITTED");
                db.sql("UPDATE dhara.grievances SET acknowledged_at=? WHERE id=?").params(dates.now(),id).update();
                if (!empty(remarks).isBlank()) addResponse(id,actor,"ACKNOWLEDGEMENT",remarks,false);
                yield "ACKNOWLEDGED";
            }
            case "REVIEW_STARTED" -> {
                requireStatus(status,"ACKNOWLEDGED","ASSIGNED","REOPENED");
                if (g.get("assigned_officer_id")==null) throw conflict("Assign a demonstration officer before starting review.");
                yield "UNDER_REVIEW";
            }
            case "INFORMATION_REQUESTED" -> {
                requireStatus(status,"UNDER_REVIEW");
                requireText(remarks,"Enter the information that the citizen should provide.");
                addResponse(id,actor,"CLARIFICATION_REQUEST",remarks,false);
                markFirstResponse(id);
                yield "INFORMATION_REQUIRED";
            }
            case "REOPENED" -> {
                requireStatus(status,"RESOLVED","REJECTED","CLOSED");
                requireText(remarks,"Enter a justification for reopening.");
                db.sql("""
                        UPDATE dhara.grievances SET review_cycle=review_cycle+1,resolved_at=NULL,
                          resolution_due_at=?,response_due_at=?,first_response_at=NULL WHERE id=?
                        """).params(dates.resolutionDue(dates.now()),dates.now().plusDays(
                        db.sql("SELECT response_days FROM dhara.grievance_categories WHERE code=?")
                                .param(g.get("category_code")).query(Integer.class).single()),id).update();
                yield "REOPENED";
            }
            case "CLOSED" -> {
                requireStatus(status,"RESOLVED","REJECTED");
                yield "CLOSED";
            }
            default -> throw conflict("Unknown grievance action.");
        };
        return transition(g,actor,action,next,remarks);
    }

    @Transactional
    public Map<String,Object> respond(String reference,Response request) {
        long actor=users.requireUser().id();
        return respond(lock(reference,request.version()),request,actor);
    }

    private Map<String,Object> respond(Map<String,Object> g,Response request,long actor) {
        requireOpen(g);
        long id=number(g,"id");
        boolean citizen=number(g,"complainant_id")==actor;
        if (citizen && request.internal()) throw new InvalidRequestException("Citizen clarification must be visible to the review team.");
        String next=value(g,"status");
        if (citizen) {
            requireStatus(next,"INFORMATION_REQUIRED");
            next="UNDER_REVIEW";
        } else if (!request.internal()) markFirstResponse(id);
        String kind=citizen?"CITIZEN_CLARIFICATION":request.internal()?"INTERNAL_NOTE":"OFFICER_RESPONSE";
        addResponse(id,actor,kind,request.text(),request.internal());
        return transition(g,actor,kind,next,null);
    }

    private void addResponse(long id,long actor,String kind,String text,boolean internal) {
        db.sql("""
                INSERT INTO dhara.grievance_responses(grievance_id,actor_id,response_type,response_text,visibility)
                VALUES(?,?,?,?,?)
                """).params(id,actor,kind,text.strip(),internal?"INTERNAL":"CITIZEN").update();
    }

    private void markFirstResponse(long id) {
        db.sql("UPDATE dhara.grievances SET first_response_at=COALESCE(first_response_at,?) WHERE id=?").params(dates.now(),id).update();
    }

    @Transactional
    public Map<String,Object> schedule(String reference,Hearing request) {
        return schedule(lock(reference,request.version()),request,users.requireUser().id(),null);
    }

    private Map<String,Object> schedule(Map<String,Object> g,Hearing request,long actor,Long replaces) {
        if (replaces==null) requireStatus(value(g,"status"),"UNDER_REVIEW","HEARING_COMPLETED");
        if (request.date().isBefore(dates.today())) throw new InvalidRequestException("Choose today or a future hearing date in Asia/Kolkata.");
        requireFormalStage(g);
        Long officer=(Long)g.get("assigned_officer_id");
        if (officer==null) throw conflict("Assign a hearing officer first.");
        requireOfficer(officer);
        long hearing=db.sql("SELECT nextval('dhara.grievance_hearings_id_seq')").query(Long.class).single();
        String serial="DHARA-HRG-%d-%06d".formatted(dates.today().getYear(),hearing);
        db.sql("""
                INSERT INTO dhara.grievance_hearings(id,grievance_id,reference,review_cycle,replaces_id,scheduled_date,scheduled_time,
                  location,purpose,officer_id,status,remarks,actor_id) VALUES(?,?,?,?,?,?,?,?,?,?,'SCHEDULED',?,?)
                """).params(hearing,g.get("id"),serial,g.get("review_cycle"),replaces,request.date(),request.time(),request.location().strip(),
                request.purpose().strip(),officer,request.remarks(),actor).update();
        return transition(g,actor,replaces==null?"HEARING_SCHEDULED":"HEARING_RESCHEDULED","HEARING_SCHEDULED",serial);
    }

    @Transactional
    public Map<String,Object> reschedule(long hearing,Hearing request) {
        long actor=users.requireUser().id();
        var g=lockHearing(hearing,request.version());
        requireText(request.remarks(),"Enter a reason for rescheduling.");
        updateHearing(hearing,"RESCHEDULED",request.remarks(),null);
        return schedule(g,request,actor,hearing);
    }

    @Transactional
    public Map<String,Object> hearingDecision(long hearing,HearingDecision request,boolean complete) {
        long actor=users.requireUser().id();
        var g=lockHearing(hearing,request.version());
        if (complete) {
            requireFormalStage(g);
            LocalDate scheduled=db.sql("SELECT scheduled_date FROM dhara.grievance_hearings WHERE id=?")
                    .param(hearing).query(LocalDate.class).single();
            if (scheduled.isAfter(dates.today())) throw conflict("Record the outcome on or after the scheduled hearing date.");
            requireText(request.outcome(),"Record the hearing findings and outcome.");
        }
        updateHearing(hearing,complete?"COMPLETED":"CANCELLED",request.remarks(),request.outcome());
        return transition(g,actor,complete?"HEARING_COMPLETED":"HEARING_CANCELLED",
                complete?"HEARING_COMPLETED":"UNDER_REVIEW",request.remarks());
    }

    private void updateHearing(long hearing,String status,String remarks,String outcome) {
        db.sql("UPDATE dhara.grievance_hearings SET status=?,remarks=?,outcome=?,updated_at=now() WHERE id=?")
                .params(status,remarks,outcome,hearing).update();
    }

    private Map<String,Object> lockHearing(long hearing,long version) {
        long id=db.sql("SELECT grievance_id FROM dhara.grievance_hearings WHERE id=?").param(hearing).query(Long.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Hearing not found."));
        var g=lock(Long.toString(id),version);
        requireStatus(value(g,"status"),"HEARING_SCHEDULED");
        var record=db.sql("SELECT status FROM dhara.grievance_hearings WHERE id=?").param(hearing).query(String.class).single();
        requireStatus(record,"SCHEDULED");
        return g;
    }

    @Transactional
    public Map<String,Object> resolve(String reference,Resolution request,boolean reject) {
        long actor=users.requireUser().id();
        if (reject!=(request.outcome()==Outcome.REJECTED)) throw new InvalidRequestException("Use the appropriate resolution or rejection action.");
        return resolve(lock(reference,request.version()),request,actor);
    }

    private Map<String,Object> resolve(Map<String,Object> g,Resolution request,long actor) {
        if (!REVIEW.contains(value(g,"status"))) throw conflict("Start the review and complete or cancel any scheduled hearing before deciding.");
        long id=number(g,"id");
        if ("ACQUISITION_OBJECTION".equals(g.get("grievance_type"))) {
            requireFormalStage(g);
            if (request.outcome()!=Outcome.WITHDRAWN_BY_COMPLAINANT && !db.sql("""
                    SELECT EXISTS(SELECT 1 FROM dhara.grievance_hearings WHERE grievance_id=? AND review_cycle=? AND status='COMPLETED')
                    """).params(id,g.get("review_cycle")).query(Boolean.class).single()) {
                throw conflict("Complete a formal objection hearing in the current review cycle before recording a decision.");
            }
        }
        db.sql("""
                INSERT INTO dhara.grievance_resolutions(grievance_id,review_cycle,outcome,findings,decision,corrective_action,actor_id)
                VALUES(?,?,?,?,?,?,?)
                """).params(id,g.get("review_cycle"),request.outcome().name(),request.findings().strip(),request.decision().strip(),
                request.correctiveAction(),actor).update();
        db.sql("UPDATE dhara.grievances SET resolved_at=? WHERE id=?").params(dates.now(),id).update();
        addResponse(id,actor,"DECISION",request.decision().strip(),false);
        markFirstResponse(id);
        String next=request.outcome()==Outcome.REJECTED?"REJECTED":"RESOLVED";
        return transition(g,actor,next,next,null);
    }

    @Transactional
    public Map<String,Object> escalate(String reference,Assignment request) {
        return escalate(lock(reference,request.version()),request,users.requireUser().id());
    }

    private Map<String,Object> escalate(Map<String,Object> g,Assignment request,long actor) {
        requireOpen(g);
        if (!"OVERDUE".equals(g.get("deadline_status"))) throw conflict("Only overdue open grievances can be escalated.");
        long id=number(g,"id");
        Long previous=(Long)g.get("assigned_officer_id");
        if (Objects.equals(previous,request.officerId())) throw conflict("Choose a different escalation officer.");
        requireOfficer(request.officerId());
        if (db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.grievance_escalations WHERE grievance_id=? AND review_cycle=? AND escalated_to=?)
                """).params(id,g.get("review_cycle"),request.officerId()).query(Boolean.class).single()) {
            throw conflict("This grievance was already escalated to that officer in the current review cycle.");
        }
        db.sql("""
                INSERT INTO dhara.grievance_escalations(grievance_id,previous_officer_id,escalated_to,actor_id,review_cycle,reason)
                VALUES(?,?,?,?,?,?)
                """).params(id,previous,request.officerId(),actor,g.get("review_cycle"),request.remarks()).update();
        db.sql("UPDATE dhara.grievances SET assigned_officer_id=?,priority=COALESCE(?,priority) WHERE id=?")
                .params(request.officerId(),request.priority()==null?null:request.priority().name(),id).update();
        saveAssignment(id,previous,request.officerId(),actor,request.remarks());
        return transition(g,actor,"ESCALATED",value(g,"status"),request.remarks());
    }

    private void requireOfficer(long officer) {
        boolean valid=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id WHERE u.id=? AND u.active AND r.code IN (
                """+OFFICER_ROLES+"))").param(officer).query(Boolean.class).single();
        if (!valid) throw new InvalidRequestException("Select an active demonstration grievance officer.");
    }

    private void saveAssignment(long id,Long previous,long officer,long actor,String reason) {
        db.sql("""
                INSERT INTO dhara.grievance_assignments(grievance_id,previous_officer_id,assigned_officer_id,actor_id,reason)
                VALUES(?,?,?,?,?)
                """).params(id,previous,officer,actor,reason.strip()).update();
    }

    private void requireFormalStage(Map<String,Object> g) {
        if (!"ACQUISITION_OBJECTION".equals(g.get("grievance_type"))) return;
        boolean active=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.workflow_instances w JOIN dhara.workflow_stages s ON s.id=w.current_stage_id
                    WHERE w.application_id=? AND w.status='ACTIVE' AND s.code='objections_hearing')
                """).param(g.get("application_id")).query(Boolean.class).single();
        if (!active) throw conflict("Formal objection hearings and decisions are available in the active Objections & Hearing stage.");
    }

    private Map<String,Object> lock(String reference,long expected) {
        var first=get(reference);
        workflows.findForChange(number(first,"application_id")).orElseThrow(this::missing);
        var record=get(Long.toString(number(first,"id")));
        if (number(record,"version")!=expected) throw conflict("The grievance has changed. Reload it before trying again.");
        return record;
    }

    private Map<String,Object> transition(Map<String,Object> g,long actor,String action,String next,String remarks) {
        long id=number(g,"id");
        db.sql("UPDATE dhara.grievances SET status=?,version=version+1,updated_at=now() WHERE id=?").params(next,id).update();
        log(id,actor,action,value(g,"status"),next,remarks);
        return get(Long.toString(id));
    }

    private void log(long id,long actor,String action,String previous,String next,String remarks) {
        db.sql("""
                INSERT INTO dhara.grievance_activity_logs(grievance_id,actor_id,action,previous_status,new_status,remarks)
                VALUES(?,?,?,?,?,?)
                """).params(id,actor,action,previous,next,remarks).update();
    }

    private void requireStatus(String status,String... allowed) {
        if (!List.of(allowed).contains(status)) throw conflict("This action is unavailable for status "+status.toLowerCase(Locale.ROOT).replace('_',' ')+".");
    }

    private void requireOpen(Map<String,Object> grievance) {
        if (FINAL.contains(value(grievance,"status"))) throw conflict("Reopen the grievance before making further changes.");
    }

    private void requireText(String text,String message) {
        if (empty(text).isBlank()) throw new InvalidRequestException(message);
    }

    private static long number(Map<String,Object> map,String field) { return ((Number)map.get(field)).longValue(); }
    private static String value(Map<String,Object> map,String field) { return Objects.toString(map.get(field),""); }
    private static String empty(String str) { return str==null?"":str.strip(); }
    private static LocalDate date(Map<String,Object> map,String field) {
        return map.get(field) instanceof java.sql.Date sql?sql.toLocalDate():(LocalDate)map.get(field);
    }

    private BusinessRuleException conflict(String message) { return new BusinessRuleException(message); }
    private ResourceNotFoundException missing() { return new ResourceNotFoundException("Grievance not found."); }

    public List<Map<String,Object>> eligibleNotices(String reference) {
        return db.sql("""
                SELECT n.id,n.reference,n.current_version,v.title,p.objection_deadline
                FROM dhara.notices n JOIN dhara.notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
                JOIN dhara.notice_publications p ON p.notice_id=n.id AND p.version=n.current_version
                WHERE n.application_id=? AND n.status='PUBLISHED' AND p.channel='DHARA_PUBLIC_PORTAL' AND p.effective_date<=?
                ORDER BY n.id
                """).params(applications.resolveId(reference),dates.today()).query().listOfRows();
    }

    public List<Map<String,Object>> responses(String reference) {
        var actor=users.requireUser();
        long id=number(get(reference),"id");
        boolean staff=Set.of("lao","district","rr","state","central").contains(actor.role());
        return db.sql("""
                SELECT r.id,r.response_type,r.response_text,r.visibility,r.created_at,u.full_name AS actor
                FROM dhara.grievance_responses r JOIN dhara.users u ON u.id=r.actor_id
                WHERE r.grievance_id=? AND (? OR r.visibility='CITIZEN') ORDER BY r.id
                """).params(id,staff).query().listOfRows();
    }

    public Map<String,Object> details(String reference) {
        var g=get(reference);
        long id=number(g,"id");
        var resolutions=db.sql("""
                SELECT r.review_cycle,r.outcome,r.findings,r.decision,r.corrective_action,r.resolved_at,u.full_name AS officer
                FROM dhara.grievance_resolutions r JOIN dhara.users u ON u.id=r.actor_id
                WHERE r.grievance_id=? ORDER BY r.id DESC
                """).param(id).query().listOfRows();
        var assignments=db.sql("""
                SELECT a.reason,a.assigned_at,u.full_name AS officer,previous.full_name AS previous_officer,
                  actor.full_name AS assigned_by FROM dhara.grievance_assignments a JOIN dhara.users u ON u.id=a.assigned_officer_id
                LEFT JOIN dhara.users previous ON previous.id=a.previous_officer_id JOIN dhara.users actor ON actor.id=a.actor_id
                WHERE a.grievance_id=? ORDER BY a.id DESC
                """).param(id).query().listOfRows();
        return Map.of("grievance",g,"resolutions",resolutions,"assignments",assignments);
    }

    public List<Map<String,Object>> history(String reference) {
        return db.sql("""
                SELECT l.id,l.action,l.previous_status,l.new_status,l.remarks,l.created_at,u.full_name AS actor
                FROM dhara.grievance_activity_logs l JOIN dhara.users u ON u.id=l.actor_id
                WHERE l.grievance_id=? ORDER BY l.id DESC
                """).param(number(get(reference),"id")).query().listOfRows();
    }

    public List<Map<String,Object>> hearings(String reference) {
        return db.sql("""
                SELECT h.id,h.reference,h.review_cycle,h.scheduled_date,h.scheduled_time::text AS scheduled_time,
                  h.location,h.purpose,h.status,h.remarks,h.outcome,h.created_at,u.full_name AS officer,
                  g.reference AS grievance_reference,a.case_number
                FROM dhara.grievance_hearings h JOIN dhara.users u ON u.id=h.officer_id
                JOIN dhara.grievances g ON g.id=h.grievance_id JOIN dhara.applications a ON a.id=g.application_id
                WHERE h.grievance_id=? ORDER BY h.id DESC
                """).param(number(get(reference),"id")).query().listOfRows();
    }

    public List<Map<String,Object>> escalations(String reference) {
        return db.sql("""
                SELECT e.id,e.review_cycle,e.reason,e.escalated_at,u.full_name AS escalated_to,p.full_name AS previous_officer
                FROM dhara.grievance_escalations e JOIN dhara.users u ON u.id=e.escalated_to
                LEFT JOIN dhara.users p ON p.id=e.previous_officer_id WHERE e.grievance_id=? ORDER BY e.id DESC
                """).param(number(get(reference),"id")).query().listOfRows();
    }

    private static final String DOCUMENTS="""
            SELECT d.id,d.document_version_id,d.created_at,
              COALESCE(d.filename,v.original_file_name) AS filename,COALESCE(d.content_type,v.content_type) AS content_type,
              COALESCE(d.sha256,v.sha256_checksum) AS checksum,COALESCE(d.file_size,v.file_size) AS file_size
            FROM dhara.grievance_documents d LEFT JOIN dhara.document_versions v ON v.id=d.document_version_id
            """;

    public List<Map<String,Object>> documents(String reference) {
        return db.sql(DOCUMENTS+" WHERE d.grievance_id=? ORDER BY d.id")
                .param(number(get(reference),"id")).query().listOfRows();
    }

    public record Evidence(Resource content,String filename,String contentType) {}

    public Evidence evidence(String reference,long evidence) {
        var row=db.sql("""
                SELECT COALESCE(d.storage_key,v.storage_key) AS path,
                    COALESCE(d.filename,v.original_file_name) AS filename,COALESCE(d.content_type,v.content_type) AS content_type
                FROM dhara.grievance_documents d LEFT JOIN dhara.document_versions v ON v.id=d.document_version_id
                WHERE d.grievance_id=? AND d.id=?
                """).params(number(get(reference),"id"),evidence).query(ROW).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Grievance evidence not found."));
        return new Evidence(storage.load(value(row,"path")),value(row,"filename"),value(row,"content_type"));
    }

    @Transactional
    public Map<String,Object> upload(String reference,long version,MultipartFile file) {
        long actor=users.requireUser().id();
        var g=lock(reference,version);
        requireOpen(g);
        FileStorageService.ValidatedFile data;
        try {
            data=storage.validate(file.getOriginalFilename(),file.getInputStream());
        } catch (IOException exception) {
            throw new InvalidRequestException("The evidence file could not be read.");
        }
        long id=number(g,"id");
        String key="%d/%d/v1-%s.%s".formatted(number(g,"application_id"),id,UUID.randomUUID(),data.extension());
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCompletion(int status) {
                if (status!=STATUS_ROLLED_BACK) return;
                try {
                    storage.remove(key);
                } catch (RuntimeException exception) {
                    LoggerFactory.getLogger(GrievanceService.class).error("Could not remove a rolled-back grievance file.",exception);
                }
            }
        });
        storage.store(key,data);
        db.sql("""
                INSERT INTO dhara.grievance_documents(grievance_id,filename,storage_key,content_type,sha256,file_size,actor_id)
                VALUES(?,?,?,?,?,?,?)
                """).params(id,data.filename(),key,data.contentType(),data.checksum(),data.bytes().length,actor).update();
        return transition(g,actor,"EVIDENCE_UPLOADED",value(g,"status"),null);
    }

    @Transactional
    public Map<String,Object> linkDocument(String reference,DocumentLink request) {
        return linkDocument(lock(reference,request.version()),request.documentVersionId(),users.requireUser().id());
    }

    private Map<String,Object> linkDocument(Map<String,Object> g,long version,long actor) {
        requireOpen(g);
        long id=number(g,"id");
        long document=db.sql("""
                SELECT v.document_id FROM dhara.document_versions v JOIN dhara.documents d ON d.id=v.document_id
                WHERE v.id=? AND d.application_id=?
                """).params(version,g.get("application_id")).query(Long.class).optional()
                .orElseThrow(() -> new InvalidRequestException("Select an application document version from this case."));
        int inserted=db.sql("""
                INSERT INTO dhara.grievance_documents(grievance_id,document_id,document_version_id,actor_id)
                VALUES(?,?,?,?) ON CONFLICT(grievance_id,document_version_id) DO NOTHING
                """).params(id,document,version,actor).update();
        if (inserted==0) throw conflict("That document version is already associated.");
        return transition(g,actor,"EVIDENCE_LINKED",value(g,"status"),null);
    }

    private record Fixture(String key,String category,String name,String title,String description,String state,int age) {}

    @Transactional
    public void provision() {
        String reference="DHARA-MP-2026-000001";
        long app=applications.resolveId(reference);
        var workflow=workflows.findForChange(app).orElseThrow(this::missing);
        Long eligible=eligibleNotices(reference).stream().filter(n -> n.get("objection_deadline")!=null)
                .map(n -> number(n,"id")).findFirst().orElse(null);
        Long relatedNotice=db.sql("""
                SELECT id FROM dhara.notices WHERE application_id=? AND type_code='PRELIMINARY_ACQUISITION_NOTIFICATION'
                ORDER BY id LIMIT 1
                """).param(app).query(Long.class).optional().orElse(null);
        var fixtures=List.of(
                new Fixture("MEASUREMENT","LAND_MEASUREMENT_DISPUTE","Meera Solanki","Incorrect measurement at the service-road edge",
                    "The fictional survey overlay shows a narrower strip than the recorded field measurement.","ASSIGNED",1),
                new Fixture("JOINT","LAND_OWNERSHIP_DISPUTE","Nirmala Chouhan","Joint ownership share clarification",
                    "The synthetic register shows multiple ownership shares. Please explain how the parcel was matched.","INFORMATION_REQUIRED",3),
                new Fixture("BOUNDARY","ACQUISITION_BOUNDARY_OBJECTION","Harish Parmar","Boundary objection at the irrigation bund",
                    "The fictional acquisition line crosses the approach to the irrigation bund. Please review the geometry.","UNDER_REVIEW",1),
                new Fixture("NOTICE","NOTICE_RELATED_GRIEVANCE","Savitri Pawar","Clarification on the preliminary notice",
                    "The demonstration village name needs a cross-reference in the next project communication.","SUBMITTED",0),
                new Fixture("ACCESS","AGRICULTURAL_ACCESS_CONCERN","Meera Solanki","Farm crossing access during construction",
                    "Please review the planned service-road crossing for the synthetic farm parcel.","HEARING_SCHEDULED",2),
                new Fixture("REHAB","REHABILITATION_GRIEVANCE","Vijay Rathore","Rehabilitation information request",
                    "The fictional household requests the schedule for future relocation information meetings.","SUBMITTED",0),
                new Fixture("COMPENSATION","COMPENSATION_DISPUTE","Harish Parmar","Clarify future valuation criteria",
                    "Please record the request to explain the fictional land classification before valuation.","UNDER_REVIEW",2),
                new Fixture("OVERDUE","AGRICULTURAL_ACCESS_CONCERN","Savitri Pawar","Overdue irrigation path response",
                    "The applicant requested a written response on the demonstration irrigation path and is still waiting.","ASSIGNED",35),
                new Fixture("RESOLVED","PROCEDURAL_GRIEVANCE","Meera Solanki","Request for the demonstration parcel register",
                    "Please explain how to view the notice and parcel summary for this fictional project.","RESOLVED",5),
                new Fixture("ESCALATED","ENVIRONMENTAL_CONCERN","Vijay Rathore","Drainage review near a demonstration field",
                    "The synthetic service-road design should be reviewed for drainage and seasonal water access.","ESCALATED",37)
        );
        for (Fixture fixture:fixtures) {
            boolean exists=db.sql("SELECT EXISTS(SELECT 1 FROM dhara.grievances WHERE application_id=? AND seed_key=?)")
                    .params(app,fixture.key()).query(Boolean.class).single();
            if (exists) continue;
            long citizen=db.sql("SELECT id FROM dhara.users WHERE full_name=? AND organization='Depalpur demonstration community'")
                    .param(fixture.name()).query(Long.class).single();
            Long parcel=db.sql("""
                    SELECT p.parcel_id FROM dhara.application_land_parcels p
                    JOIN dhara.acquisition_boundaries b ON b.id=p.acquisition_boundary_id AND b.active
                    JOIN dhara.parcel_ownerships o ON o.parcel_id=p.parcel_id
                    JOIN dhara.grievance_landowner_users c ON c.land_owner_id=o.land_owner_id
                    WHERE b.application_id=? AND c.user_id=? ORDER BY p.parcel_id LIMIT 1
                    """).params(app,citizen).query(Long.class).optional().orElse(null);
            boolean formal=fixture.key().equals("BOUNDARY") && eligible!=null
                    && Set.of("statutory_notifications","objections_hearing").contains(workflow.getCurrentStage().getCode());
            Long notice=formal?eligible:fixture.key().equals("NOTICE")?relatedNotice:null;
            var g=create(new Registration(reference,fixture.category(),formal?Kind.ACQUISITION_OBJECTION:Kind.GENERAL_GRIEVANCE,
                    fixture.title(),fixture.description(),"Provide a written demonstration finding and refer any follow-up to the responsible team.",
                    parcel,notice),citizen,formal?dates.now():dates.now().minusDays(fixture.age()),fixture.key());
            long id=number(g,"id");
            if(fixture.key().equals("MEASUREMENT") || fixture.key().equals("ACCESS")) {
                var sample=db.sql("""
                        SELECT d.current_version_id FROM dhara.documents d JOIN dhara.document_types t ON t.id=d.document_type_id
                        WHERE d.application_id=? AND t.code='CADASTRAL_MAP' AND d.current_version_id IS NOT NULL ORDER BY d.id LIMIT 1
                        """).param(app).query(Long.class).optional();
                if (sample.isPresent()) g=linkDocument(g,sample.get(),citizen);
            }
            if ("SUBMITTED".equals(fixture.state()) || g.get("assigned_officer_id")==null) continue;
            long officer=number(g,"assigned_officer_id");
            g=act(g,new Action(number(g,"version"),"Your fictional report has been received."),"ACKNOWLEDGED",officer);
            if ("ASSIGNED".equals(fixture.state())) {
                transition(g,officer,"ASSIGNMENT_CONFIRMED","ASSIGNED",null);
                continue;
            }
            g=act(g,new Action(number(g,"version"),null),"REVIEW_STARTED",officer);
            switch(fixture.state()) {
                case "INFORMATION_REQUIRED" -> act(g,new Action(number(g,"version"),
                        "Please identify the synthetic share and field reference you would like reviewed."),"INFORMATION_REQUESTED",officer);
                case "HEARING_SCHEDULED" -> schedule(g,new Hearing(number(g,"version"),dates.today(),LocalTime.of(10,30),
                        "Depalpur demonstration review room","Review the proposed agricultural crossing.",null),officer,null);
                case "RESOLVED" -> {
                    g=respond(g,new Response(number(g,"version"),"The map and notice register are available in the DHARA demonstration portal.",false),officer);
                    resolve(g,new Resolution(number(g,"version"),Outcome.ACCEPTED,"The parcel register is present on the linked fictional case.",
                            "The requested demonstration information was provided.",null),officer);
                }
                case "ESCALATED" -> {
                    Optional<Long> escalation=db.sql("""
                            SELECT u.id FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id
                            WHERE r.code='state' AND u.active ORDER BY u.id LIMIT 1
                            """).query(Long.class).optional();
                    if(escalation.isPresent()) escalate(g,new Assignment(number(g,"version"),escalation.get(),
                            "The fictional response target has elapsed. Request state-level review.",Priority.HIGH),officer);
                }
                default -> { /* The fixture remains available for officer review. */ }
            }
        }
    }
}
