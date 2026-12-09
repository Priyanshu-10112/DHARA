package com.dhara.field.service;

import com.dhara.compensation.service.DemoFinancialInitializer;
import com.dhara.compensation.service.FinancialContext;
import com.dhara.document.service.DocumentService;
import com.dhara.document.storage.FileStorageService;
import com.dhara.notice.service.NoticePdfService;
import com.dhara.notice.service.NoticeService;
import com.dhara.field.dto.FieldRequests.*;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.math.BigDecimal;
import java.util.*;
import java.util.List;
import javax.imageio.ImageIO;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import static com.dhara.compensation.service.FinancialContext.*;

@Component
@Profile("dev")
@Order(130)
@ConditionalOnProperty(name="dhara.field.provision-demo",havingValue="true",matchIfMissing=true)
public class DemoFieldInitializer implements ApplicationRunner {
    private static final String SECONDARY="DHARA-MP-DEMO-2026-900005";
    private final JdbcClient db;
    private final FinancialContext context;
    private final FieldService service;
    private final PossessionService possessions;
    private final FieldCalendar calendar;
    private final FileStorageService storage;
    private final ObjectProvider<DemoFinancialInitializer> finance;
    private final NoticeService notices;
    private final DocumentService documents;
    private final NoticePdfService pdf;

    public DemoFieldInitializer(JdbcClient db,FinancialContext context,FieldService service,PossessionService possessions,
                                FieldCalendar calendar,FileStorageService storage,ObjectProvider<DemoFinancialInitializer> finance,
                                NoticeService notices,DocumentService documents,NoticePdfService pdf) {
        this.db=db; this.context=context; this.service=service; this.possessions=possessions; this.calendar=calendar; this.storage=storage;
        this.finance=finance; this.notices=notices; this.documents=documents; this.pdf=pdf;
    }

    @Override @Transactional
    public void run(ApplicationArguments args) throws IOException {
        long app=context.application("DHARA-MP-2026-000001");
        context.lock(app);
        long survey=user("amit.singh@example.com"), supervisor=user("ramesh.patel@example.com");
        var parcels=parcels(app);
        var image=sampleImage();
        if (!parcels.isEmpty()) primary(app,parcels,survey,supervisor,image);
        var financial=finance.getIfAvailable();
        if (financial!=null) {
            financial.provisionPossessionTrainingCase();
            advanced(context.application(SECONDARY),survey,supervisor,image);
        }
    }

    private void primary(long app,List<Map<String,Object>> parcels,long survey,long supervisor,FileStorageService.ValidatedFile image) {
        var types=List.of("LAND_SURVEY","LAND_SURVEY","LAND_SURVEY","LAND_IDENTIFICATION","BOUNDARY_DEMARCATION","LAND_MEASUREMENT",
                "PRELIMINARY_SITE_INSPECTION","ASSET_INSPECTION","SIA_FIELD_VISIT","LAND_SURVEY","LAND_IDENTIFICATION",
                "LAND_MEASUREMENT","BOUNDARY_DEMARCATION","OWNERSHIP_VERIFICATION","REHABILITATION_SITE_INSPECTION",
                "POSSESSION_VERIFICATION","LAND_HANDOVER","PROJECT_PROGRESS_INSPECTION");
        var names=List.of("Depalpur field survey walkthrough","Irrigation crossing inspection for review","Verified field survey sample",
                "Parcel access and identification","Boundary marker discrepancy","Measurement outside-parcel sample",
                "Service-road preliminary site visit","Parcel asset inventory","Community meeting site survey","Overdue canal access survey",
                "South approach parcel identification","North approach field measurement","Boundary marker follow-up",
                "Joint ownership field check","Future rehabilitation site review","Future possession readiness check",
                "Future handover planning","Future works observation");
        var states=List.of("ASSIGNED","IN_PROGRESS","VERIFIED","IN_PROGRESS","ON_HOLD","REJECTED","VERIFIED","ASSIGNED","PENDING_VERIFICATION",
                "ASSIGNED","IN_PROGRESS","IN_PROGRESS","ASSIGNED","ASSIGNED","ASSIGNED","ASSIGNED","ASSIGNED","ASSIGNED");
        for (int index=0;index<types.size();index++) {
            String seed="FIELD-PRIMARY-"+index;
            if (taskSeed(app,seed).isPresent()) continue;
            var parcel=parcels.get(index%parcels.size());
            long parcelId=integer(parcel,"parcel_id");
            long actor=index==7?user("anil.tiwari@example.com"):index==14?user("pooja.joshi@example.com"):survey;
            var due=index==9?calendar.today().minusDays(2):calendar.today().plusDays(3+index);
            var task=service.create(app,new Task(types.get(index),names.get(index),"Synthetic Depalpur training activity for the existing acquisition case.",
                    due,index==9?Priority.HIGH:Priority.MEDIUM,List.of(parcelId),actor),supervisor,seed);
            long taskId=integer(task,"id");
            String state=states.get(index);
            if (!"ASSIGNED".equals(state)) task=service.act(task,new Action(integer(task,"version"),null),"start",actor);
            if (index<13) {
                var entry=inspection(task,parcel,actor,index==5,index,"Fictional site observations for "+names.get(index)+".");
                service.storeEvidence(entry,"INSPECTION",image,"PHOTO","Synthetic illustration for the filed demonstration inspection.",null,actor);
                if (index==1 || List.of(2,5,6,8,10,12).contains(index)) {
                    entry=service.review(entry,"INSPECTION","submit",new Action(0L,null),actor);
                    if (List.of(2,6,10,12).contains(index)) service.review(entry,"INSPECTION","verify",new Action(1L,"Demonstration evidence reviewed."),supervisor);
                    if (index==5) service.review(entry,"INSPECTION","reject",new Action(1L,"The demonstration location is outside the expected parcel."),supervisor);
                }
            }
            if (index<8) {
                var dpr=service.daily(task,new Daily(integer(task,"version"),null,calendar.today().minusDays(index),
                        "Review the synthetic parcel register and planned site access.","Completed the fictional parcel comparison.",
                        "Confirm remaining map references.","Demonstration access notes.","Reconcile the next day's parcel notes.",
                        List.of(new DailyItem(parcelId,index==0?65:100,"Illustrative area comparison"))),actor);
                service.storeEvidence(dpr,"DAILY",image,"PHOTO","Synthetic field evidence illustration.",null,actor);
                if (index==1 || index==2 || index==6) {
                    dpr=service.review(dpr,"DAILY","submit",new Action(0L,null),actor);
                    if (index!=1) service.review(dpr,"DAILY","verify",new Action(1L,"Fictional daily report reviewed."),supervisor);
                }
            }
            switch (state) {
                case "VERIFIED","PENDING_VERIFICATION","REJECTED" -> {
                    task=service.progress(task,new Progress(integer(task,"version"),100,"Fictional work reported complete."),actor);
                    task=service.act(task,new Action(integer(task,"version"),null),"submit",actor);
                    if ("VERIFIED".equals(state)) service.act(task,new Action(integer(task,"version"),"Verified fictional field exercise."),"verify",supervisor);
                    if ("REJECTED".equals(state)) service.act(task,new Action(integer(task,"version"),"Correct the out-of-range coordinates."),"reject",supervisor);
                }
                case "ON_HOLD" -> service.act(task,new Action(integer(task,"version"),"Await a synthetic boundary marker clarification."),"hold",supervisor);
                case "IN_PROGRESS" -> service.progress(task,new Progress(integer(task,"version"),50,"Fictional work in progress."),actor);
                default -> { /* Assigned fixtures are ready to start. */ }
            }
            if (index<6) service.createIssue(app,new Issue(IssueCategory.values()[index],
                    List.of("Irrigation crossing access","Boundary marker mismatch","Joint ownership reference","Measurement note mismatch",
                    "Missing fictional parcel note","Drainage access concern").get(index),
                    "Synthetic field issue requiring an operational follow-up.",Priority.MEDIUM,
                    index==0?calendar.today().minusDays(1):calendar.today().plusDays(index),parcelId,taskId,null),survey,seed);
        }
    }

    private void advanced(long app,long officer,long supervisor,FileStorageService.ValidatedFile image) {
        context.lock(app);
        notices.provisionPossessionTrainingHistory(supervisor);
        var samples=new ArrayList<DocumentService.Sample>();
        for (var spec:List.of(List.of("possession_execution","POSSESSION_CERTIFICATE","Simulated parcel readiness evidence"),
                List.of("award_compensation","COMPENSATION_AWARD","Training compensation evidence"),
                List.of("payment","PAYMENT_EVIDENCE","Training payment reconciliation"))) {
            var bytes=pdf.render(spec.get(2),SECONDARY,"Synthetic readiness documents prepared for the dedicated field training case.",
                    1,"Simulation",FieldReports.DISCLAIMER);
            samples.add(new DocumentService.Sample(spec.get(0),spec.get(1),spec.get(2),new ByteArrayResource(bytes) {
                @Override public String getFilename() { return spec.get(1).toLowerCase(Locale.ROOT)+".pdf"; }
            }));
        }
        documents.provisionPossessionTrainingEvidence(samples,supervisor);
        int cleared=db.sql("""
                UPDATE dhara.application_compliance_gates g SET status='CLEARED',cleared_by=?,cleared_at=now(),
                  remarks='Demonstration financial and evidence readiness checked for the dedicated training case.',version=version+1
                FROM dhara.compliance_gates d WHERE g.gate_id=d.id AND d.code='s38' AND g.application_id=? AND g.status='PENDING'
                """).params(supervisor,app).update();
        if (cleared>0) db.sql("""
                INSERT INTO dhara.workflow_history(application_id,workflow_instance_id,actor_id,action,new_stage_id,new_status,remarks,gate_code,created_at)
                SELECT application_id,id,?,'GATE_CLEARED',current_stage_id,'ACTIVE','Fictional Phase 10 training history.','s38',now()
                FROM dhara.workflow_instances WHERE application_id=?
                """).params(supervisor,app).update();
        int index=0;
        for (var parcel:parcels(app)) {
            String seed="POSSESSION-READINESS-"+index++;
            if (taskSeed(app,seed).isPresent()) continue;
            long parcelId=integer(parcel,"parcel_id");
            var task=service.create(app,new Task("POSSESSION_VERIFICATION","Simulated parcel readiness review",
                    "Review the independent fictional Phase 10 training parcel.",calendar.today(),Priority.HIGH,List.of(parcelId),officer),supervisor,seed);
            task=service.act(task,new Action(0L,null),"start",officer);
            var inspection=inspection(task,parcel,officer,false,0,"Synthetic readiness checks for the dedicated field training parcel.");
            service.storeEvidence(inspection,"INSPECTION",image,"PHOTO","Synthetic illustration. No site visit is represented.",null,officer);
            inspection=service.review(inspection,"INSPECTION","submit",new Action(0L,null),officer);
            service.review(inspection,"INSPECTION","verify",new Action(1L,"Verified the fictional readiness evidence."),supervisor);
            task=service.progress(task,new Progress(1L,100,"Synthetic training assessment"),officer);
            task=service.act(task,new Action(2L,null),"submit",officer);
            service.act(task,new Action(3L,"Verified the demonstration parcel readiness."),"verify",supervisor);
        }
        if (!possessions.possessions(app).isEmpty() || parcels(app).isEmpty()) return;
        var parcel=parcels(app).getFirst();
        long document=db.sql("""
                SELECT d.current_version_id FROM dhara.documents d JOIN dhara.document_types t ON t.id=d.document_type_id
                WHERE d.application_id=? AND t.code='POSSESSION_CERTIFICATE'
                """).param(app).query(Long.class).single();
        BigDecimal area=decimal(parcel,"affected_area_m2").divide(BigDecimal.valueOf(2),4,java.math.RoundingMode.DOWN);
        var record=possessions.record(app,new Possession(integer(parcel,"parcel_id"),area,calendar.today(),
                "FIELD-TRAINING-RECORDED",document,"Fictional initial portion; the remaining area is available for rehearsal."),officer);
        possessions.decidePossession(integer(record,"id"),new Action(0L,"Verified the fictional portion."),"verify",supervisor);
        possessions.handover(integer(record,"id"),new Handover(1L,area,calendar.today(),"FIELD-TRAINING-HANDOVER",
                user("suresh.choudhary@example.com"),document,"Fictional handover ready for receiving officer confirmation."),supervisor);
    }

    private Map<String,Object> inspection(Map<String,Object> task,Map<String,Object> parcel,long actor,boolean outside,int age,String observations) {
        var lon=BigDecimal.valueOf(((Number)parcel.get("longitude")).doubleValue());
        var lat=BigDecimal.valueOf(((Number)parcel.get("latitude")).doubleValue());
        if (outside) lon=lon.add(new BigDecimal("0.025"));
        return service.inspect(task,new Inspection(integer(task,"version"),null,integer(parcel,"parcel_id"),
                calendar.today().minusDays(age),new com.dhara.field.dto.FieldRequests.Point(lon,lat,null,null,Source.DEMO_COORDINATE),
                observations,"Illustrative finding derived from a synthetic parcel location.","Review the fictional parcel and evidence."),actor);
    }

    private List<Map<String,Object>> parcels(long app) {
        return db.sql("""
                SELECT i.parcel_id,i.affected_area_m2,ST_X(ST_PointOnSurface(i.intersection_geometry)) longitude,
                  ST_Y(ST_PointOnSurface(i.intersection_geometry)) latitude
                FROM dhara.application_land_parcels i JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                WHERE b.active AND i.application_id=? ORDER BY i.parcel_id
                """).param(app).query().listOfRows();
    }

    private Optional<Long> taskSeed(long app,String seed) {
        return db.sql("SELECT id FROM dhara.field_tasks WHERE application_id=? AND seed_key=?").params(app,seed).query(Long.class).optional();
    }

    private long user(String email) {
        return db.sql("SELECT id FROM dhara.users WHERE email=? AND active").param(email).query(Long.class).single();
    }

    private FileStorageService.ValidatedFile sampleImage() throws IOException {
        var image=new BufferedImage(800,450,BufferedImage.TYPE_INT_RGB);
        Graphics2D graphics=image.createGraphics();
        try {
            graphics.setColor(new Color(220,235,244)); graphics.fillRect(0,0,800,450);
            graphics.setColor(new Color(114,151,98)); graphics.fillPolygon(new int[]{0,240,540,800,800,0},new int[]{250,170,255,185,450,450},6);
            graphics.setColor(new Color(211,188,136)); graphics.fillPolygon(new int[]{200,420,520,630},new int[]{450,220,220,450},4);
            graphics.setColor(new Color(15,40,65)); graphics.fillRect(0,0,800,75); graphics.fillRect(0,393,800,57);
            graphics.setColor(Color.WHITE); graphics.setFont(new Font(Font.SANS_SERIF,Font.BOLD,26));
            graphics.drawString("DHARA — SYNTHETIC FIELD ILLUSTRATION",25,46);
            graphics.setFont(new Font(Font.SANS_SERIF,Font.PLAIN,22)); graphics.drawString("Fictional field access scene · No site photography",25,430);
        } finally { graphics.dispose(); }
        var bytes=new ByteArrayOutputStream();
        ImageIO.write(image,"png",bytes);
        return storage.validate("dhara-synthetic-field-illustration.png",new ByteArrayInputStream(bytes.toByteArray()));
    }
}
