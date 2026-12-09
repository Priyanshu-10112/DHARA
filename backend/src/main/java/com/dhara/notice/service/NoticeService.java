package com.dhara.notice.service;

import com.dhara.application.service.ApplicationService;
import com.dhara.common.exception.*;
import com.dhara.notice.dto.NoticeDto.*;
import com.dhara.user.context.DemoUserContext;
import com.dhara.workflow.repository.WorkflowInstanceRepository;
import java.time.LocalDate;
import java.util.*;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.ColumnMapRowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NoticeService {
    private static final ColumnMapRowMapper ROW = new ColumnMapRowMapper();
    private static final String REGISTER = """
            SELECT n.id,n.application_id,n.type_code,n.reference,n.status,n.current_version,n.revision,n.replaces_id,
                   n.created_at,n.updated_at,v.title,v.content,v.snapshot,t.name AS category,t.statutory_reference,
                   s.code AS stage_code,s.display_name AS stage_name,c.case_number,c.project_name,c.state,c.district,
                   t.response_days,t.hearing_applicable,array_to_string(t.required_channels,',') required_channels
            FROM dhara.notices n JOIN dhara.notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
            JOIN dhara.notice_types t ON t.code=n.type_code JOIN dhara.workflow_stages s ON s.id=t.stage_id
            JOIN dhara.notice_case_context c ON c.id=n.application_id
            """;
    private static final String DEADLINE = """
            CASE WHEN p.effective_date > :today THEN 'UPCOMING'
                 WHEN COALESCE(p.objection_deadline,p.hearing_date) IS NULL THEN 'CLOSED'
                 WHEN COALESCE(p.objection_deadline,p.hearing_date) < :today THEN 'EXPIRED'
                 WHEN COALESCE(p.objection_deadline,p.hearing_date) <= :today + 7 THEN 'DUE_SOON'
                 ELSE 'OPEN' END
            """;

    private final JdbcClient db;
    private final ApplicationService applications;
    private final WorkflowInstanceRepository workflows;
    private final DemoUserContext users;
    private final NoticeGenerationService generation;
    private final NoticePdfService pdf;
    private final NoticeDeadlineService calendar;

    public NoticeService(JdbcClient db, ApplicationService applications, WorkflowInstanceRepository workflows,
                         DemoUserContext users, NoticeGenerationService generation, NoticePdfService pdf,
                         NoticeDeadlineService calendar) {
        this.db=db;
        this.applications=applications;
        this.workflows=workflows;
        this.users=users;
        this.generation=generation;
        this.pdf=pdf;
        this.calendar=calendar;
    }

    public List<Map<String,Object>> types() {
        return db.sql("""
                SELECT t.code,t.name,t.statutory_reference,t.response_days,t.hearing_applicable,
                       array_to_string(t.required_channels,',') required_channels,s.code AS stage_code
                FROM dhara.notice_types t JOIN dhara.workflow_stages s ON s.id=t.stage_id ORDER BY s.sequence_order,t.code
                """).query().listOfRows();
    }

    public List<Map<String,Object>> templates() {
        return db.sql("SELECT * FROM dhara.notice_templates ORDER BY type_code,version DESC").query().listOfRows();
    }

    public List<Map<String,Object>> list(String reference) {
        return db.sql(REGISTER+" WHERE n.application_id=? ORDER BY s.sequence_order,n.id")
                .param(applications.resolveId(reference)).query().listOfRows();
    }

    public Map<String,Object> get(long id) {
        return db.sql(REGISTER+" WHERE n.id=?").param(id).query(ROW).optional().orElseThrow(this::missing);
    }

    public List<Map<String,Object>> versions(long id) {
        get(id);
        return db.sql("""
                SELECT version,title,content,snapshot,template_version,remarks,actor_id,created_at
                FROM dhara.notice_versions WHERE notice_id=? ORDER BY version DESC
                """).param(id).query().listOfRows();
    }

    public Map<String,Object> associations(long id) {
        get(id);
        var parcels=db.sql("""
                SELECT p.id,p.khasra_number,p.ulpin,p.village_name FROM dhara.notice_land_parcels link
                JOIN dhara.land_parcels p ON p.id=link.parcel_id JOIN dhara.notices n ON n.id=link.notice_id
                WHERE n.id=? AND link.version=n.current_version ORDER BY p.id
                """).param(id).query().listOfRows();
        var documents=db.sql("""
                SELECT d.id,d.title,link.document_version_id FROM dhara.notice_documents link
                JOIN dhara.documents d ON d.id=link.document_id JOIN dhara.notices n ON n.id=link.notice_id
                WHERE n.id=? AND link.version=n.current_version ORDER BY d.id
                """).param(id).query().listOfRows();
        return Map.of("parcels",parcels,"documents",documents);
    }

    public List<Map<String,Object>> history(long id) {
        get(id);
        return db.sql("""
                SELECT l.version,l.action,l.previous_status,l.new_status,l.remarks,l.created_at,u.full_name AS actor
                FROM dhara.notice_activity_logs l JOIN dhara.users u ON u.id=l.actor_id
                WHERE l.notice_id=? ORDER BY l.id DESC
                """).param(id).query().listOfRows();
    }

    public List<Map<String,Object>> publications(long id) {
        get(id);
        return db.sql("""
                SELECT p.channel,p.reference,p.version,p.publication_date,p.effective_date,p.objection_deadline,
                       p.hearing_date,p.remarks,u.full_name AS publisher,
                       COALESCE(p.objection_deadline,p.hearing_date)-:today AS remaining_days,
                """+DEADLINE+"""
                 AS deadline_status FROM dhara.notice_publications p JOIN dhara.users u ON u.id=p.actor_id
                WHERE p.notice_id=:id ORDER BY p.id
                """).param("today",calendar.today()).param("id",id).query().listOfRows();
    }

    public Map<String,Object> publicList(Filter filter) {
        return page(filter,null,false);
    }

    public Map<String,Object> publicNotice(String reference) {
        var filter = new Filter(null,null,null,null,null,null,null,null,0,1,null);
        var page = page(filter,reference,false);
        @SuppressWarnings("unchecked")
        var rows = (List<Map<String,Object>>) page.get("items");
        if (rows.isEmpty()) throw missing();
        return rows.getFirst();
    }

    public Map<String,Object> upcoming(String application) {
        if (application==null) return page(new Filter(null,null,null,null,null,null,null,null,0,100,null),null,true);
        long app=applications.resolveId(application);
        var records=db.sql("""
                SELECT n.id,n.reference,n.type_code,v.title,p.effective_date,p.publication_date,p.objection_deadline,p.hearing_date,
                       COALESCE(p.objection_deadline,p.hearing_date)-:today AS remaining_days,
                """+DEADLINE+"""
                 AS deadline_status
                FROM dhara.notices n JOIN dhara.notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
                JOIN LATERAL (SELECT p.* FROM dhara.notice_publications p WHERE p.notice_id=n.id AND p.version=v.version
                    ORDER BY (p.channel='DHARA_PUBLIC_PORTAL') DESC,p.id LIMIT 1) p ON TRUE
                WHERE n.application_id=:app AND n.status='PUBLISHED'
                  AND COALESCE(p.objection_deadline,p.hearing_date)>=:today
                ORDER BY COALESCE(p.objection_deadline,p.hearing_date),n.id LIMIT 100
                """).param("today",calendar.today()).param("app",app).query().listOfRows();
        return Map.of("items",records);
    }

    private Map<String,Object> page(Filter f, String reference, boolean upcoming) {
        if (f.from()!=null && f.to()!=null && f.from().isAfter(f.to())) throw new InvalidRequestException("Enter a valid publication date range.");
        int page = f.page()==null ? 0 : f.page();
        int size = f.size()==null ? 20 : f.size();
        String source = """
                WITH candidates AS (
                  SELECT n.reference,n.id,n.type_code,v.title,t.name AS category,t.statutory_reference,
                         c.case_number,c.project_name,c.district,c.state,p.publication_date,p.effective_date,
                         p.objection_deadline,p.hearing_date,p.reference AS publication_reference,
                         COALESCE(p.objection_deadline,p.hearing_date)-:today AS remaining_days,
                """+DEADLINE+"""
                   AS deadline_status
                  FROM dhara.notices n JOIN dhara.notice_versions v ON v.notice_id=n.id AND v.version=n.current_version
                  JOIN dhara.notice_publications p ON p.notice_id=n.id AND p.version=v.version AND p.channel='DHARA_PUBLIC_PORTAL'
                  JOIN dhara.notice_types t ON t.code=n.type_code JOIN dhara.notice_case_context c ON c.id=n.application_id
                  WHERE n.status='PUBLISHED' AND (:upcoming OR p.effective_date<=:today)
                  AND (NOT :upcoming OR COALESCE(p.objection_deadline,p.hearing_date)>=:today)
                  AND n.reference=COALESCE(:reference,n.reference)
                  AND (:search='' OR position(lower(:search) in lower(concat_ws(' ',v.title,c.project_name,c.case_number,n.reference)))>0)
                  AND (:caseNumber='' OR c.case_number=:caseNumber)
                  AND (:type='' OR n.type_code=:type)
                  AND (:state='' OR lower(c.state)=lower(:state))
                  AND (:district='' OR lower(c.district)=lower(:district))
                  AND p.publication_date >= COALESCE(CAST(:start AS date),p.publication_date)
                  AND p.publication_date <= COALESCE(CAST(:end AS date),p.publication_date)
                )
                """;
        var params = new HashMap<String,Object>();
        params.put("today",calendar.today());
        params.put("upcoming",upcoming);
        params.put("reference",reference);
        params.put("search",empty(f.search()));
        params.put("caseNumber",empty(f.caseNumber()));
        params.put("type",empty(f.typeCode()));
        params.put("state",empty(f.state()));
        params.put("district",empty(f.district()));
        params.put("start",f.from());
        params.put("end",f.to());
        params.put("deadlineStatus",empty(f.deadlineStatus()));
        String filtered = " FROM candidates WHERE (:deadlineStatus='' OR deadline_status=:deadlineStatus)";
        long count=db.sql(source+"SELECT count(*)"+filtered).params(params).query(Long.class).single();
        params.put("limit",size);
        params.put("offset",page*size);
        String order="oldest".equals(f.sort()) ? "publication_date ASC,id ASC" : "publication_date DESC,id DESC";
        var rows=db.sql(source+"SELECT *"+filtered+" ORDER BY "+order+" LIMIT :limit OFFSET :offset")
                .params(params).query().listOfRows();
        return Map.of("items",rows,"total",count,"page",page,"size",size);
    }

    @Transactional
    public Map<String,Object> create(String reference, Draft draft, boolean generated) {
        return create(applications.resolveId(reference),draft,generated,users.requireUser().id(),null,null);
    }

    private Map<String,Object> create(long app, Draft draft, boolean generated, long actor, String seed, Long replaces) {
        lockWorkflow(app);
        var type = type(draft.typeCode());
        var ctx = db.sql("SELECT * FROM dhara.notice_case_context WHERE id=?").param(app).query(ROW).optional()
                .orElseThrow(() -> new InvalidRequestException("Submit the application before creating notices."));
        long id=db.sql("SELECT nextval('dhara.notices_id_seq')").query(Long.class).single();
        String reference="DHARA-DEMO-NOT-%d-%06d".formatted(calendar.today().getYear(),id);
        String title=draft.title()==null ? str(type,"name") : draft.title().strip();
        var content=draft.content();
        Integer templateVersion=null;
        if (generated) {
            var template=db.sql("SELECT * FROM dhara.notice_templates WHERE type_code=? ORDER BY version DESC LIMIT 1")
                    .param(draft.typeCode()).query(ROW).optional()
                    .orElseThrow(() -> new ResourceNotFoundException("Notice template not found."));
            templateVersion=num(template,"version").intValue();
            content=generation.render(str(template,"content"), templateValues(ctx,type,reference));
        }
        validateContent(title,content);
        db.sql("""
                INSERT INTO dhara.notices(id,application_id,type_code,reference,status,created_by,seed_key,replaces_id)
                VALUES (?,?,?,?,'DRAFT',?,?,?)
                """).params(id,app,draft.typeCode(),reference,actor,seed,replaces).update();
        addVersion(getSnapshot(ctx,type,reference),id,1,app,title,content,"Draft / pending simulation review",templateVersion,null,actor);
        activity(id,1,actor,generated?"GENERATED":"CREATED",null,"DRAFT",null);
        return get(id);
    }

    private Map<String,String> templateValues(Map<String,Object> ctx, Map<String,Object> type, String reference) {
        return Map.ofEntries(
                Map.entry("category",str(type,"name")),Map.entry("project",str(ctx,"project_name")),
                Map.entry("case",str(ctx,"case_number")),Map.entry("organization",str(ctx,"applicant_organization")),
                Map.entry("location",location(ctx)),Map.entry("description",fallback(ctx,"description","Project description unavailable.")),
                Map.entry("stage",str(type,"stage_name")),Map.entry("officer",officer(ctx,type)),
                Map.entry("reference",reference),Map.entry("date",calendar.today().toString()),
                Map.entry("hearing",ctx.get("public_hearing_date")==null?"No hearing date recorded in the application.":"Application hearing date: "+ctx.get("public_hearing_date")+"."),
                Map.entry("deadline",type.get("response_days")==null?"No simulated objection period applies to this category.":
                        "Proposed demonstration response period: "+type.get("response_days")+" days from the effective date."));
    }

    private String location(Map<String,Object> ctx) {
        return java.util.stream.Stream.of("village","tehsil","district","state")
                .map(key -> fallback(ctx,key,"")).filter(value -> !value.isBlank()).collect(java.util.stream.Collectors.joining(", "));
    }

    private String officer(Map<String,Object> ctx, Map<String,Object> type) {
        return db.sql("""
                SELECT COALESCE(u.full_name,s.responsible_label)
                FROM dhara.workflow_instances w JOIN dhara.workflow_stage_records sr ON sr.workflow_instance_id=w.id
                JOIN dhara.workflow_stages s ON s.id=sr.stage_id LEFT JOIN dhara.users u ON u.id=sr.assigned_user_id
                WHERE w.application_id=? AND sr.stage_id=?
                """).params(ctx.get("id"),type.get("stage_id")).query(String.class).optional().orElse("Demonstration workflow team");
    }

    private String getSnapshot(Map<String,Object> ctx, Map<String,Object> type, String reference) {
        long app=num(ctx,"id").longValue();
        var gis=db.sql("""
                SELECT count(p.id) AS parcels, round((ST_Area(ST_UnaryUnion(ST_Collect(p.intersection_geometry))::geography)/10000)::numeric,6) AS hectares,
                       string_agg(lp.khasra_number,', ' ORDER BY lp.id) AS khasra
                FROM dhara.acquisition_boundaries b JOIN dhara.application_land_parcels p ON p.acquisition_boundary_id=b.id
                JOIN dhara.land_parcels lp ON lp.id=p.parcel_id WHERE b.active AND b.application_id=?
                """).param(app).query().singleRow();
        return """
                Notice reference: %s | Acquisition case: %s
                Category: %s | Demonstration reference: %s
                Project: %s | Applicant organization: %s
                Location: %s
                Proposed area: %s %s
                Calculated unique affected area: %s | Affected parcel count: %s
                Affected synthetic Khasra numbers: %s
                Stage: %s | Demonstration officer: %s
                Demonstration issue date: %s
                """.formatted(reference,ctx.get("case_number"),type.get("name"),fallback(type,"statutory_reference","None"),
                ctx.get("project_name"),ctx.get("applicant_organization"),location(ctx),fallback(ctx,"proposed_land_area","Unavailable"),
                fallback(ctx,"area_unit",""),gis.get("hectares")==null?"Unavailable":gis.get("hectares")+" ha",
                gis.get("parcels"),fallback(gis,"khasra","None recorded"),type.get("stage_name"),officer(ctx,type),calendar.today());
    }

    @Transactional
    public Map<String,Object> revise(long id, Revision request) {
        long actor=users.requireUser().id();
        var notice=lock(id,request.expectedVersion(),request.revision());
        var state=str(notice,"status");
        validateContent(request.title(),request.content());
        long app=num(notice,"application_id").longValue();
        if ("PUBLISHED".equals(state)) {
            boolean existing=db.sql("""
                    SELECT EXISTS(SELECT 1 FROM dhara.notices WHERE replaces_id=? AND status IN ('DRAFT','PENDING_REVIEW','APPROVED','REJECTED'))
                    """).param(id).query(Boolean.class).single();
            if (existing) throw new BusinessRuleException("A replacement is already in progress.");
            var replacement=create(app,new Draft(str(notice,"type_code"),request.title(),request.content()),false,actor,null,id);
            activity(num(replacement,"id").longValue(),1,actor,"REPLACEMENT_CREATED","DRAFT","DRAFT",request.remarks());
            return replacement;
        }
        if (!Set.of("DRAFT","REJECTED").contains(state)) throw invalidTransition();
        int version=request.expectedVersion()+1;
        var type=type(str(notice,"type_code"));
        var ctx=db.sql("SELECT * FROM dhara.notice_case_context WHERE id=?").param(app).query().singleRow();
        addVersion(getSnapshot(ctx,type,str(notice,"reference")),id,version,app,
                request.title().strip(),request.content().strip(),"Draft / pending simulation review",null,request.remarks(),actor);
        update(id,version,"DRAFT");
        activity(id,version,actor,"REVISED",state,"DRAFT",request.remarks());
        return get(id);
    }

    @Transactional
    public Map<String,Object> decide(long id, Decision request, String action) {
        long actor=users.requireUser().id();
        var notice=lock(id,request.expectedVersion(),request.revision());
        String old=str(notice,"status");
        String next=switch (action) {
            case "SUBMITTED" -> require(old,"DRAFT","PENDING_REVIEW");
            case "APPROVED" -> require(old,"PENDING_REVIEW","APPROVED");
            case "REJECTED" -> require(old,"PENDING_REVIEW","REJECTED");
            case "WITHDRAWN" -> require(old,"PUBLISHED","WITHDRAWN");
            default -> throw invalidTransition();
        };
        if (Set.of("REJECTED","WITHDRAWN").contains(action) && empty(request.remarks()).isBlank()) {
            throw new InvalidRequestException("Enter remarks for rejection or withdrawal.");
        }
        update(id,request.expectedVersion(),next);
        activity(id,request.expectedVersion(),actor,action,old,next,request.remarks());
        return get(id);
    }

    @Transactional
    public Map<String,Object> publish(long id, Publish request) {
        return publish(id,request,users.requireUser().id());
    }

    private Map<String,Object> publish(long id, Publish request, long actor) {
        return publish(id,request,actor,null);
    }

    private Map<String,Object> publish(long id, Publish request, long actor, NoticeDeadlineService.Dates historical) {
        var notice=lock(id,request.expectedVersion(),request.revision());
        require(str(notice,"status"),"APPROVED","PUBLISHED");
        long app=num(notice,"application_id").longValue();
        var type=type(str(notice,"type_code"));
        var stage=db.sql("""
                SELECT sr.status FROM dhara.workflow_stage_records sr JOIN dhara.workflow_instances w ON w.id=sr.workflow_instance_id
                WHERE w.application_id=? AND sr.stage_id=? AND w.status<>'REJECTED'
                """).params(app,type.get("stage_id")).query(String.class).optional().orElse("PENDING");
        if (!"ACTIVE".equals(stage) && !("COMPLETED".equals(stage) && (notice.get("replaces_id")!=null || historical!=null))) {
            throw new BusinessRuleException("Publish only at the applicable active stage or through a replacement for a completed stage.");
        }
        var channels = new LinkedHashSet<>(request.channels());
        if (channels.size()!=request.channels().size()) throw new InvalidRequestException("Choose each publication channel once.");
        var required = empty((String) notice.get("required_channels"));
        if (!required.isBlank() && !channels.stream().map(Enum::name).toList().containsAll(List.of(required.split(",")))) {
            throw new InvalidRequestException("Select all required demonstration publication channels: "+required);
        }
        Integer days = (Integer) type.get("response_days");
        var dates=historical!=null?historical:calendar.resolve(request.effectiveDate(),request.objectionDeadline(),request.hearingDate(),
                days,Boolean.TRUE.equals(type.get("hearing_applicable")));
        if (notice.get("replaces_id") instanceof Number predecessor) {
            // Publishing future-dated replacements would make the current public record disappear early.
            if (dates.effective().isAfter(calendar.today())) throw new InvalidRequestException("A replacement publication must be effective today.");
            var previous=get(predecessor.longValue());
            if (!"PUBLISHED".equals(previous.get("status"))) throw new BusinessRuleException("The replaced notice is no longer published.");
            int oldVersion=num(previous,"current_version").intValue();
            update(predecessor.longValue(),oldVersion,"SUPERSEDED");
            activity(predecessor.longValue(),oldVersion,actor,"SUPERSEDED","PUBLISHED","SUPERSEDED","Replaced by "+notice.get("reference"));
        }
        var references=new LinkedHashMap<Channel,String>();
        for (Channel channel : channels) {
            long seq=db.sql("SELECT nextval('dhara.notice_publication_seq')").query(Long.class).single();
            String token=switch (channel) {
                case DEMO_GAZETTE -> "GAZ";
                case DHARA_PUBLIC_PORTAL -> "WEB";
                case DEMO_LOCAL_NOTICE_BOARD -> "BOARD";
                case DEMO_NEWSPAPER_RECORD -> "NEWS";
            };
            references.put(channel,"DHARA-DEMO-%s-%d-%06d".formatted(token,dates.publication().getYear(),seq));
        }
        String issue="Simulation publication: "+dates.publication()+" | Effective: "+dates.effective()
                +"\nObjection deadline: "+Objects.toString(dates.deadline(),"Not applicable")
                +" | Hearing: "+Objects.toString(dates.hearing(),"Not applicable")+"\n"
                +references.entrySet().stream().map(entry -> entry.getKey()+": "+entry.getValue())
                .collect(java.util.stream.Collectors.joining("\n"));
        String key=pdf.save(app,id,request.expectedVersion(),str(notice,"title"),
                str(notice,"snapshot")+"\n"+issue,str(notice,"content"),"Published simulation");
        for (var entry : references.entrySet()) {
            db.sql("""
                    INSERT INTO dhara.notice_publications(notice_id,version,channel,reference,publication_date,effective_date,
                        objection_deadline,hearing_date,remarks,pdf_key,actor_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)
                    """).params(id,request.expectedVersion(),entry.getKey().name(),entry.getValue(),dates.publication(),dates.effective(),
                    dates.deadline(),dates.hearing(),request.remarks(),key,actor).update();
        }
        update(id,request.expectedVersion(),"PUBLISHED");
        activity(id,request.expectedVersion(),actor,"PUBLISHED","APPROVED","PUBLISHED",request.remarks());
        return get(id);
    }

    public Resource file(long id, Integer version) {
        var notice=get(id);
        int target=version==null?num(notice,"current_version").intValue():version;
        String key=db.sql("""
                SELECT COALESCE((SELECT p.pdf_key FROM dhara.notice_publications p
                    WHERE p.notice_id=v.notice_id AND p.version=v.version ORDER BY p.id LIMIT 1),v.pdf_key)
                FROM dhara.notice_versions v WHERE v.notice_id=? AND v.version=?
                """).params(id,target).query(String.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Notice PDF version not found."));
        return pdf.load(key);
    }

    @Transactional
    public void provision(String reference, boolean primary) {
        long app=applications.resolveId(reference);
        lockWorkflow(app);
        long actor=db.sql("SELECT applicant_id FROM dhara.applications WHERE id=?").param(app).query(Long.class).single();
        for (var type : types()) {
            String code=str(type,"code");
            if (primary == code.equals("GENERAL_PUBLIC_NOTICE")) continue;
            boolean exists=db.sql("SELECT EXISTS(SELECT 1 FROM dhara.notices WHERE application_id=? AND seed_key=?)")
                    .params(app,code).query(Boolean.class).single();
            if (exists) continue;
            var notice=create(app,new Draft(code,null,null),true,actor,code,null);
            long id=num(notice,"id").longValue();
            if (primary) {
                boolean active=db.sql("""
                        SELECT EXISTS(SELECT 1 FROM dhara.workflow_instances w
                         JOIN dhara.workflow_stages s ON s.id=w.current_stage_id
                         WHERE w.application_id=? AND w.status='ACTIVE' AND s.code=?)
                        """).params(app,notice.get("stage_code")).query(Boolean.class).single();
                if (active && "PRELIMINARY_ACQUISITION_NOTIFICATION".equals(code)) {
                    update(id,1,"PENDING_REVIEW");
                    activity(id,1,actor,"SUBMITTED","DRAFT","PENDING_REVIEW","Provisioned for demonstration review.");
                }
            } else {
                update(id,1,"PENDING_REVIEW");
                activity(id,1,actor,"SUBMITTED","DRAFT","PENDING_REVIEW","Demonstration public portal sample.");
                update(id,1,"APPROVED");
                activity(id,1,actor,"APPROVED","PENDING_REVIEW","APPROVED","Demonstration public portal sample.");
                boolean atIntake=workflows.findByApplicationId(app).orElseThrow().getCurrentStage().getCode().equals("project_initiation");
                if (atIntake) publish(id,new Publish(1,2L,List.of(Channel.DHARA_PUBLIC_PORTAL),null,null,null,"Internal demonstration sample."),actor);
            }
        }
    }

    @Transactional
    public void provisionPossessionTrainingHistory(long actor) {
        long app=applications.resolveId("DHARA-MP-DEMO-2026-900005");
        lockWorkflow(app);
        for (String type : List.of("PRELIMINARY_ACQUISITION_NOTIFICATION","RR_SCHEME_SUMMARY","ACQUISITION_DECLARATION")) {
            String seed="FIELD-TRAINING-"+type;
            if (db.sql("SELECT EXISTS(SELECT 1 FROM dhara.notices WHERE application_id=? AND seed_key=?)")
                    .params(app,seed).query(Boolean.class).single()) continue;
            var record=create(app,new Draft(type,null,null),true,actor,seed,null);
            long id=num(record,"id").longValue();
            update(id,1,"PENDING_REVIEW");
            activity(id,1,actor,"SUBMITTED","DRAFT","PENDING_REVIEW","Synthetic training history.");
            update(id,1,"APPROVED");
            activity(id,1,actor,"APPROVED","PENDING_REVIEW","APPROVED","Synthetic training history.");
            boolean preliminary=type.startsWith("PRELIMINARY");
            var date=calendar.today().minusDays(preliminary?50:5);
            var channels=type.equals("RR_SCHEME_SUMMARY")?List.of(Channel.DEMO_GAZETTE,Channel.DHARA_PUBLIC_PORTAL):
                    List.of(Channel.DEMO_GAZETTE,Channel.DHARA_PUBLIC_PORTAL,Channel.DEMO_NEWSPAPER_RECORD);
            publish(id,new Publish(1,2L,channels,null,null,null,"Historical simulation for the dedicated field training case."),actor,
                    new NoticeDeadlineService.Dates(date,date,preliminary?date.plusDays(30):null,null));
        }
    }

    private void addVersion(String snapshot,long id,int version,long app,String title,String content,String status,
                            Integer templateVersion,String remarks,long actor) {
        String key=pdf.save(app,id,version,title,snapshot,content,status);
        db.sql("""
                INSERT INTO dhara.notice_versions(notice_id,version,title,content,template_version,pdf_key,snapshot,remarks,actor_id)
                VALUES(?,?,?,?,?,?,?,?,?)
                """).params(id,version,title,content,templateVersion,key,snapshot,remarks,actor).update();
        db.sql("""
                INSERT INTO dhara.notice_land_parcels(notice_id,version,parcel_id)
                SELECT ?,?,p.parcel_id FROM dhara.application_land_parcels p JOIN dhara.acquisition_boundaries b ON b.id=p.acquisition_boundary_id
                WHERE b.application_id=? AND b.active
                """).params(id,version,app).update();
        db.sql("""
                INSERT INTO dhara.notice_documents(notice_id,version,document_id,document_version_id)
                SELECT ?,?,d.id,d.current_version_id FROM dhara.documents d JOIN dhara.notices n ON n.id=?
                JOIN dhara.notice_types t ON t.code=n.type_code AND t.stage_id=d.workflow_stage_id
                WHERE d.application_id=? AND d.current_version_id IS NOT NULL
                """).params(id,version,id,app).update();
    }

    private Map<String,Object> type(String code) {
        return db.sql("""
                SELECT t.*,s.code AS stage_code,s.display_name AS stage_name
                FROM dhara.notice_types t JOIN dhara.workflow_stages s ON s.id=t.stage_id WHERE t.code=?
                """).param(code).query(ROW).optional().orElseThrow(() -> new ResourceNotFoundException("Notice type not found."));
    }

    private Map<String,Object> lock(long id,int expected,long revision) {
        long app=db.sql("SELECT application_id FROM dhara.notices WHERE id=?").param(id).query(Long.class).optional()
                .orElseThrow(this::missing);
        lockWorkflow(app);
        var row=get(id);
        if (num(row,"current_version").intValue()!=expected || num(row,"revision").longValue()!=revision) {
            throw new BusinessRuleException("The notice has changed. Refresh it before retrying.");
        }
        return row;
    }

    private void lockWorkflow(long app) {
        workflows.findForChange(app).orElseThrow(() -> new InvalidRequestException("A submitted workflow is required for notices."));
    }

    private void update(long id,int version,String state) {
        db.sql("UPDATE dhara.notices SET status=?,current_version=?,revision=revision+1,updated_at=now() WHERE id=?")
                .params(state,version,id).update();
    }

    private void activity(long id,int version,long actor,String action,String before,String after,String remarks) {
        db.sql("""
                INSERT INTO dhara.notice_activity_logs(notice_id,version,actor_id,action,previous_status,new_status,remarks)
                VALUES(?,?,?,?,?,?,?)
                """).params(id,version,actor,action,before,after,remarks).update();
    }

    private void validateContent(String title,String content) {
        if (empty(title).isBlank() || empty(content).isBlank() || content.length()>12000 ||
                content.contains("{{") || content.contains("}}")) {
            throw new InvalidRequestException("Enter a title and complete notice content without unresolved placeholders (up to 12,000 characters).");
        }
    }

    private String require(String actual,String expected,String next) {
        if (!expected.equals(actual)) throw invalidTransition();
        return next;
    }

    private BusinessRuleException invalidTransition() { return new BusinessRuleException("This action is unavailable for the current notice status."); }
    private ResourceNotFoundException missing() { return new ResourceNotFoundException("Notice not found."); }
    private static Number num(Map<String,Object> row,String key) { return (Number) row.get(key); }
    private static String str(Map<String,Object> row,String key) { return Objects.toString(row.get(key),""); }
    private static String fallback(Map<String,Object> row,String key,String fallback) { return Objects.toString(row.get(key),fallback); }
    private static String empty(String value) { return value==null?"":value.strip(); }
}
