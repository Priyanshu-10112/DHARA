package com.dhara.compensation.service;

import com.dhara.compensation.dto.FinancialRequests.*;
import com.dhara.compensation.dto.FinancialRequests.Process;
import com.dhara.rehabilitation.dto.RehabilitationRequests.*;
import com.dhara.rehabilitation.service.RehabilitationService;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import static com.dhara.compensation.service.FinancialContext.*;

@Component
@Profile("dev")
@Order(120)
@ConditionalOnProperty(name="dhara.financial.provision-demo",havingValue="true",matchIfMissing=true)
public class DemoFinancialInitializer implements ApplicationRunner {
    private final JdbcClient db;
    private final FinancialContext context;
    private final CompensationService compensation;
    private final RehabilitationService rehabilitation;

    public DemoFinancialInitializer(JdbcClient db,FinancialContext context,CompensationService compensation,RehabilitationService rehabilitation) {
        this.db=db;
        this.context=context;
        this.compensation=compensation;
        this.rehabilitation=rehabilitation;
    }

    @Override @Transactional
    public void run(ApplicationArguments args) {
        long primary=context.application("DHARA-MP-2026-000001");
        context.lock(primary);
        long valuationOfficer=user("anil.tiwari@example.com"),awardOfficer=user("ramesh.patel@example.com"),
                financeOfficer=user("kavita.mehta@example.com"),rrOfficer=user("pooja.joshi@example.com");
        if (compensation.awards(primary).isEmpty()) {
            prepare(primary,valuationOfficer,awardOfficer,false,false);
            Long grievance=db.sql("""
                    SELECT id FROM dhara.grievances WHERE application_id=? AND seed_key='JOINT' AND parcel_id IS NOT NULL
                    """).param(primary).query(Long.class).optional().orElse(null);
            if (grievance!=null) {
                // Only the matching synthetic ownership share is flagged for review.
                db.sql("""
                        UPDATE dhara.compensation_beneficiaries e SET held=true,hold_grievance_id=g.id,
                            hold_remarks='Fictional joint ownership share under review'
                        FROM dhara.grievances g,dhara.compensation_award_items i,
                            dhara.application_land_parcels p,dhara.compensation_awards a
                        WHERE g.id=? AND e.land_owner_id=g.land_owner_id AND i.id=e.award_item_id
                          AND p.id=i.impact_id AND p.parcel_id=g.parcel_id AND a.id=i.award_id AND a.application_id=?
                        """).params(grievance,primary).update();
            }
        }
        int target=db.sql("SELECT COALESCE(estimated_families,0) FROM dhara.applications WHERE id=?").param(primary).query(Integer.class).single();
        families(primary,target,rrOfficer,false,false);
        provisionCase(900001,"Depalpur Service Road Valuation (Demo)",7,primary,valuationOfficer,awardOfficer,financeOfficer,rrOfficer);
        provisionCase(900002,"Depalpur Junction Award Review (Demo)",8,primary,valuationOfficer,awardOfficer,financeOfficer,rrOfficer);
        provisionCase(900003,"Depalpur Access Disbursement (Demo)",9,primary,valuationOfficer,awardOfficer,financeOfficer,rrOfficer);
        provisionCase(900004,"Depalpur Farm Access Rehabilitation (Demo)",10,primary,valuationOfficer,awardOfficer,financeOfficer,rrOfficer);
    }

    @Transactional
    public void provisionPossessionTrainingCase() {
        provisionCase(900005,"Depalpur Field Handover Training (Demo)",11,context.application("DHARA-MP-2026-000001"),
                user("anil.tiwari@example.com"),user("ramesh.patel@example.com"),
                user("kavita.mehta@example.com"),user("pooja.joshi@example.com"));
    }

    private void provisionCase(int number,String name,int stage,long primary,long valuer,long awarder,long finance,long rr) {
        String reference="DHARA-MP-DEMO-2026-"+number;
        if (db.sql("SELECT EXISTS(SELECT 1 FROM dhara.applications WHERE case_number=?)").param(reference).query(Boolean.class).single()) return;
        long app=db.sql("""
                INSERT INTO dhara.applications(case_number,applicant_id,jurisdiction_id,project_name,project_type,applicant_organization,
                    village,purpose,description,status,created_at,updated_at,submitted_at,scheduled_area,estimated_families)
                SELECT ?,applicant_id,jurisdiction_id,?,project_type,applicant_organization,village,
                    'Synthetic financial lifecycle exercise','Fictional DHARA training case with a separate synthetic parcel set.',
                    'SUBMITTED',now(),now(),now(),false,3 FROM dhara.applications WHERE id=? RETURNING id
                """).params(reference,name,primary).query(Long.class).single();
        db.sql("""
                INSERT INTO dhara.application_history(application_id,actor_id,action,new_status,remarks,created_at)
                SELECT id,applicant_id,'SUBMITTED','SUBMITTED','Fictional Phase 9 training case.',now()
                FROM dhara.applications WHERE id=?
                """).param(app).update();
        long workflow=db.sql("""
                INSERT INTO dhara.workflow_instances(application_id,current_stage_id,status,started_at,updated_at)
                VALUES (?,?,'ACTIVE',now(),now()) RETURNING id
                """).params(app,stage).query(Long.class).single();
        db.sql("""
                INSERT INTO dhara.workflow_stage_records(workflow_instance_id,stage_id,status,assigned_user_id,started_at,completed_at,completed_by,remarks)
                SELECT ?,s.id,CASE WHEN s.id<? THEN 'COMPLETED' WHEN s.id=? THEN 'ACTIVE' ELSE 'PENDING' END,
                    CASE WHEN s.code='rr_implementation' THEN ? ELSE COALESCE(s.default_assignee_id,assigned.id) END, CASE WHEN s.id<=? THEN now() END,
                    CASE WHEN s.id<? THEN now() END,CASE WHEN s.id<? THEN COALESCE(s.default_assignee_id,assigned.id,?) END,
                    CASE WHEN s.id<? THEN 'Pre-positioned fictional Phase 9 training history.' END
                FROM dhara.workflow_stages s LEFT JOIN LATERAL (
                    SELECT u.id FROM dhara.users u JOIN dhara.roles r ON r.id=u.role_id
                    WHERE r.code=s.responsible_role_code AND u.active ORDER BY u.id LIMIT 1) assigned ON TRUE
                WHERE s.active
                """).params(workflow,stage,stage,rr,stage,stage,stage,awarder,stage).update();
        db.sql("""
                INSERT INTO dhara.workflow_history(application_id,workflow_instance_id,actor_id,action,new_stage_id,new_status,remarks,created_at)
                VALUES (?,?,?,'WORKFLOW_INITIALIZED',?,'ACTIVE','Phase 9 training case initialized at the applicable stage.',now())
                """).params(app,workflow,awarder,stage).update();
        db.sql("""
                INSERT INTO dhara.application_compliance_gates(application_id,gate_id,status,cleared_by,cleared_at,remarks)
                SELECT ?,g.id,CASE WHEN g.scheduled_area_only THEN 'NOT_APPLICABLE'
                           WHEN g.stage_id<? THEN 'CLEARED' ELSE 'PENDING' END,
                    CASE WHEN NOT g.scheduled_area_only AND g.stage_id<? THEN ? END,
                    CASE WHEN NOT g.scheduled_area_only AND g.stage_id<? THEN now() END,
                    CASE WHEN NOT g.scheduled_area_only AND g.stage_id<? THEN 'Recorded fictional training history.' END
                FROM dhara.compliance_gates g
                """).params(app,stage,stage,awarder,stage,stage).update();
        seedBoundary(app,valuer);
        var award=prepare(app,valuer,awarder,stage>=8,stage>=8);
        BigDecimal funds=decimal(award,"total");
        // This is a separate new case's opening paid-in deposit, not project cost or a new external transfer.
        db.sql("""
                INSERT INTO dhara.application_deposits(application_id,deposit_type,required_amount,deposited_amount,reference_number,status,recorded_by,deposited_at)
                VALUES (?,'ACQUISITION_COST',?,?,?,?,?,now())
                """).params(app,funds,funds,"DHARA-DEMO-DEP-"+number,"CLEARED",finance).update();
        db.sql("""
                INSERT INTO dhara.workflow_history(application_id,workflow_instance_id,actor_id,action,new_stage_id,new_status,remarks,
                    deposit_reference,deposit_amount,created_at)
                VALUES (?,?,?,'DEPOSIT_RECORDED',?,'ACTIVE','Opening synthetic training deposit.',?,?,now())
                """).params(app,workflow,finance,stage,"DHARA-DEMO-DEP-"+number,funds).update();
        if (stage>=9) {
            long awardId=integer(award,"id");
            compensation.decideAward(awardId,new Review(1L,"Synthetic approved training award."),"APPROVED",awarder);
            var allocations=compensation.beneficiaries(awardId);
            if (stage==9) {
                var first=allocations.getFirst();
                long beneficiary=integer(first,"id");
                BigDecimal half=decimal(first,"allocated").divide(BigDecimal.valueOf(2),2,java.math.RoundingMode.DOWN);
                var payment=compensation.initiate(beneficiary,new Payment("demo-opening-partial",half,Method.DEMO_TREASURY_TRANSFER),finance,null);
                compensation.process(integer(payment,"id"),new Process(0L,Result.SUCCESS,null),finance);
                var failed=compensation.initiate(beneficiary,new Payment("demo-opening-failure",half,Method.DEMO_TREASURY_TRANSFER),finance,null);
                compensation.process(integer(failed,"id"),new Process(0L,Result.FAILED,"Synthetic failed attempt for demonstration."),finance);
            } else {
                for (var allocation:allocations) {
                    if (decimal(allocation,"allocated").signum()==0) continue;
                    var payment=compensation.initiate(integer(allocation,"id"),
                            new Payment("demo-opening-cleared",decimal(allocation,"allocated"),Method.DEMO_TREASURY_TRANSFER),finance,null);
                    compensation.process(integer(payment,"id"),new Process(0L,Result.SUCCESS,null),finance);
                }
            }
        }
        families(app,3,rr,stage>=10,stage==11);
    }

    private void seedBoundary(long app,long actor) {
        long boundary=db.sql("""
                WITH chosen AS (
                    SELECT p.geometry FROM dhara.land_parcels p
                    WHERE p.source_type='DEMO_SEED' AND NOT EXISTS (
                        SELECT 1 FROM dhara.application_land_parcels previous WHERE previous.parcel_id=p.id)
                      AND p.land_use_type<>'GOVERNMENT'
                    ORDER BY (SELECT count(*) FROM dhara.parcel_ownerships o WHERE o.parcel_id=p.id) DESC,p.id LIMIT 3
                ), shape AS (SELECT ST_Multi(ST_UnaryUnion(ST_Collect(geometry))) g FROM chosen)
                INSERT INTO dhara.acquisition_boundaries(application_id,name,geometry,calculated_area_m2,source_type,status,created_by,version)
                SELECT ?,'Independent synthetic valuation parcels',g,ST_Area(g::geography),'DEMO_SEED','VERIFIED',?,1 FROM shape
                RETURNING id
                """).params(app,actor).query(Long.class).single();
        db.sql("SELECT dhara.calculate_affected_parcels(?)").param(boundary).query(Integer.class).single();
        db.sql("""
                INSERT INTO dhara.gis_verifications(application_id,acquisition_boundary_id,verified_by,previous_status,new_status,remarks,boundary_version)
                VALUES (?, ?, ?, 'PENDING_VERIFICATION','VERIFIED','Independent synthetic training geometry.',1)
                """).params(app,boundary,actor).update();
    }

    private Map<String,Object> prepare(long app,long valuer,long awarder,boolean verify,boolean submit) {
        var valuations=compensation.calculate(app,new Calculate(null,null,null,null,null),valuer);
        for (int index=0;index<valuations.size();index++) {
            var row=valuations.get(index);
            long id=integer(row,"id");
            if (index<3 && "PENDING_REVIEW".equals(row.get("status")) && compensation.assets(id).isEmpty()) {
                row=compensation.addAsset(id,new Asset(integer(row,"version"),
                        index==0?AssetType.IRRIGATION_INFRASTRUCTURE:AssetType.TREES,
                        index==0?"Fictional irrigation fitting":"Synthetic orchard trees",BigDecimal.valueOf(index+1),
                        "units",new BigDecimal("12500.00"),null),valuer);
            }
            if (verify && "PENDING_REVIEW".equals(row.get("status"))) compensation.reviewValuation(id,new Review(integer(row,"version"),
                    "Verified fictional training valuation and associated assets."),true,valuer);
        }
        var award=compensation.createAward(app,awarder,null,"PHASE9-DEMO","Synthetic training award.",verify);
        return submit?compensation.decideAward(integer(award,"id"),new Review(0L,"Prepared for demonstration award review."),"SUBMITTED",awarder):award;
    }

    private void families(long app,int target,long actor,boolean deliveryExamples,boolean fullyDelivered) {
        var owners=db.sql("""
                SELECT DISTINCT l.id,l.full_name
                FROM dhara.acquisition_boundaries b JOIN dhara.application_land_parcels p ON p.acquisition_boundary_id=b.id
                JOIN dhara.parcel_ownerships o ON o.parcel_id=p.parcel_id JOIN dhara.land_owners l ON l.id=o.land_owner_id
                WHERE b.application_id=? AND b.active AND l.owner_type='INDIVIDUAL' ORDER BY l.id
                """).param(app).query().listOfRows();
        var groups=List.of(Displacement.TENANT,Displacement.DISPLACED,Displacement.LIVELIHOOD_AFFECTED);
        for (int index=0;index<target;index++) {
            String seed="PHASE9-FAMILY-"+(index+1);
            if (db.sql("SELECT EXISTS(SELECT 1 FROM dhara.affected_families WHERE application_id=? AND seed_key=?)")
                    .params(app,seed).query(Boolean.class).single()) continue;
            var owner=index<owners.size()?owners.get(index):null;
            String name=owner==null?"Depalpur demonstration household "+(index+1):value(owner,"full_name");
            var family=rehabilitation.register(app,new Family(name,owner==null?null:Long.valueOf(integer(owner,"id")),3+index%4,
                    owner==null?groups.get(index%groups.size()):Displacement.LANDOWNING,"Fictional livelihood and relocation assessment."),actor,seed);
            long familyId=integer(family,"id");
            var eligibility=index%9==8?Eligibility.INELIGIBLE:Eligibility.ELIGIBLE;
            rehabilitation.assess(familyId,new Assessment(0L,eligibility,"Fictional household eligibility assessment."),actor);
            if (eligibility==Eligibility.INELIGIBLE) continue;
            String scheme=index%3==0?"LIVELIHOOD_ASSISTANCE":index%3==1?"TRANSPORTATION_ASSISTANCE":"RELOCATION_ASSISTANCE";
            var entitlement=rehabilitation.assign(familyId,new Entitlement(scheme,null,null,"Fictional benefit plan."),actor);
            if (deliveryExamples && (fullyDelivered || index<2)) {
                long id=integer(entitlement,"id");
                rehabilitation.decision(id,new Review(0L,"Opening synthetic approved benefit."),true,actor);
                rehabilitation.deliver(id,new Delivery(1L,"phase9-demo-opening",
                        (fullyDelivered || index==0)?decimal(entitlement,"approved_amount"):null,
                        fullyDelivered?decimal(entitlement,"approved_quantity"):index==1?BigDecimal.ONE:null,today(),null,
                        "Opening fictional benefit delivery."),actor);
            }
        }
    }

    private long user(String email) { return db.sql("SELECT id FROM dhara.users WHERE email=? AND active").param(email).query(Long.class).single(); }
}
