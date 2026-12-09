package com.dhara.rehabilitation.service;

import com.dhara.compensation.dto.FinancialRequests.Review;
import com.dhara.compensation.service.CompensationService;
import com.dhara.compensation.service.FinancialContext;
import com.dhara.rehabilitation.dto.RehabilitationRequests.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.dhara.compensation.service.FinancialContext.*;

@Service
public class RehabilitationService {
    private static final String ENTITLEMENTS="""
            SELECT e.*,s.name AS scheme_name,s.benefit_type,f.application_id,f.eligibility,f.reference AS family_reference,
               COALESCE(d.amount,0) delivered_amount,COALESCE(d.quantity,0) delivered_quantity,
               COALESCE(e.approved_amount-d.amount,0) outstanding_amount,COALESCE(e.approved_quantity-d.quantity,0) outstanding_quantity
            FROM dhara.rehabilitation_entitlements e JOIN dhara.rehabilitation_schemes s ON s.code=e.scheme_code
            JOIN dhara.affected_families f ON f.id=e.family_id
            CROSS JOIN LATERAL (SELECT COALESCE(sum(amount),0) amount,COALESCE(sum(quantity),0) quantity
                FROM dhara.rehabilitation_deliveries WHERE entitlement_id=e.id) d
            """;

    private final JdbcClient db;
    private final FinancialContext context;

    public RehabilitationService(JdbcClient db,FinancialContext context) {
        this.db=db;
        this.context=context;
    }

    public List<Map<String,Object>> schemes() {
        return db.sql("SELECT * FROM dhara.rehabilitation_schemes ORDER BY code").query().listOfRows();
    }

    public List<Map<String,Object>> families(long app,int page,int size) {
        return db.sql("""
                SELECT f.*,count(e.id) AS entitlements,count(e.id) FILTER(WHERE e.status='DELIVERED') AS delivered
                FROM dhara.affected_families f LEFT JOIN dhara.rehabilitation_entitlements e ON e.family_id=f.id
                WHERE f.application_id=? GROUP BY f.id ORDER BY f.id LIMIT ? OFFSET ?
                """).params(app,size,(long)page*size).query().listOfRows();
    }

    public List<Map<String,Object>> mine(long app) {
        return db.sql("""
                SELECT f.* FROM dhara.affected_families f JOIN dhara.grievance_landowner_users u ON u.land_owner_id=f.land_owner_id
                WHERE f.application_id=? AND u.user_id=? ORDER BY f.id
                """).params(app,context.actor()).query().listOfRows();
    }

    public Map<String,Object> family(long id) {
        return db.sql("SELECT * FROM dhara.affected_families WHERE id=?").param(id).query(ROW).optional()
                .orElseThrow(() -> missing("Affected family"));
    }

    @Transactional
    public Map<String,Object> register(String reference,Family request) {
        long app=context.application(reference);
        stage(context.lock(app),"rr_implementation");
        return register(app,request,context.actor(),null);
    }

    public Map<String,Object> register(long app,Family request,long actor,String seed) {
        if (request.ownerId()!=null && !db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.acquisition_boundaries b JOIN dhara.application_land_parcels p ON p.acquisition_boundary_id=b.id
                 JOIN dhara.parcel_ownerships o ON o.parcel_id=p.parcel_id WHERE b.application_id=? AND b.active AND o.land_owner_id=?)
                """).params(app,request.ownerId()).query(Boolean.class).single()) throw bad("Choose an affected fictional owner or leave the owner empty.");
        long id=db.sql("SELECT nextval('dhara.affected_families_id_seq')").query(Long.class).single();
        db.sql("""
                INSERT INTO dhara.affected_families(id,application_id,reference,contact,land_owner_id,family_size,
                    displacement,livelihood_impact,eligibility,seed_key)
                VALUES (?,?,?,?,?,?,?,?,'PENDING_ASSESSMENT',?)
                """).params(id,app,CompensationService.reference("FAM",id),request.contact().strip(),request.ownerId(),
                request.familySize(),request.displacement().name(),request.livelihoodImpact().strip(),seed).update();
        context.audit(app,"FAMILY",id,actor,"FAMILY_REGISTERED",null,"PENDING_ASSESSMENT",null);
        return family(id);
    }

    @Transactional
    public Map<String,Object> assess(long id,Assessment request) {
        String stage=context.lock(integer(family(id),"application_id"));
        if (!Set.of("award_compensation","rr_implementation").contains(stage)) throw conflict("Assess families during award or rehabilitation review.");
        return assess(id,request,context.actor());
    }

    public Map<String,Object> assess(long id,Assessment request,long actor) {
        var record=family(id);
        version(record,request.version());
        String previous=value(record,"eligibility");
        String next=request.eligibility().name();
        if (next.equals(previous)) throw conflict("This family already has that assessment status.");
        if (db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.rehabilitation_entitlements WHERE family_id=?
                  AND status IN ('APPROVED','PARTIALLY_DELIVERED','DELIVERED','ON_HOLD'))
                """).param(id).query(Boolean.class).single()) throw conflict("A family with an approved entitlement requires formal follow-up.");
        db.sql("UPDATE dhara.affected_families SET eligibility=?,version=version+1 WHERE id=?").params(next,id).update();
        db.sql("""
                UPDATE dhara.rehabilitation_entitlements SET status=?,version=version+1
                WHERE family_id=? AND status IN ('PENDING_ASSESSMENT','ELIGIBLE')
                """).params("ELIGIBLE".equals(next)?"ELIGIBLE":"PENDING_ASSESSMENT",id).update();
        context.audit(integer(record,"application_id"),"FAMILY",id,actor,"FAMILY_ASSESSED",previous,next,request.remarks());
        return family(id);
    }

    public Map<String,Object> entitlement(long id) {
        return db.sql(ENTITLEMENTS+" WHERE e.id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Rehabilitation entitlement"));
    }

    public List<Map<String,Object>> entitlements(long family) {
        family(family);
        return db.sql(ENTITLEMENTS+" WHERE e.family_id=? ORDER BY e.id").param(family).query().listOfRows();
    }

    @Transactional
    public Map<String,Object> assign(long familyId,Entitlement request) {
        String stage=context.lock(integer(family(familyId),"application_id"));
        if (!Set.of("award_compensation","rr_implementation").contains(stage)) throw conflict("Assign benefits during award or rehabilitation review.");
        return assign(familyId,request,context.actor());
    }

    public Map<String,Object> assign(long familyId,Entitlement request,long actor) {
        var family=family(familyId);
        if ("INELIGIBLE".equals(family.get("eligibility"))) throw conflict("Reassess the family before assigning a benefit.");
        var scheme=db.sql("SELECT * FROM dhara.rehabilitation_schemes WHERE code=?").param(request.schemeCode())
                .query(ROW).optional().orElseThrow(() -> missing("Rehabilitation scheme"));
        boolean monetary="MONETARY".equals(scheme.get("benefit_type"));
        if ((monetary && request.quantity()!=null) || (!monetary && request.amount()!=null)) {
            throw bad("Use monetary amounts or quantities according to the selected benefit type.");
        }
        BigDecimal amount=monetary?Objects.requireNonNullElse(request.amount(),decimal(scheme,"default_amount")):null;
        BigDecimal quantity=monetary?null:Objects.requireNonNullElse(request.quantity(),decimal(scheme,"default_quantity"));
        String state="ELIGIBLE".equals(family.get("eligibility"))?"ELIGIBLE":"PENDING_ASSESSMENT";
        long id=db.sql("""
                INSERT INTO dhara.rehabilitation_entitlements(family_id,scheme_code,approved_amount,approved_quantity,status,created_by,remarks)
                VALUES (?,?,?,?,?,?,?) ON CONFLICT(family_id,scheme_code) DO NOTHING RETURNING id
                """).params(familyId,request.schemeCode(),amount,quantity,state,actor,request.remarks())
                .query(Long.class).optional().orElseThrow(() -> conflict("This family already has that benefit assigned."));
        context.audit(integer(family,"application_id"),"ENTITLEMENT",id,actor,"ENTITLEMENT_ASSIGNED",null,state,request.remarks());
        return entitlement(id);
    }

    @Transactional
    public Map<String,Object> decision(long id,Review request,boolean approved) {
        long app=integer(entitlement(id),"application_id");
        stage(context.lock(app),"rr_implementation");
        return decision(id,request,approved,context.actor());
    }

    public Map<String,Object> decision(long id,Review request,boolean approved,long actor) {
        var entitlement=entitlement(id);
        version(entitlement,request.version());
        String old=value(entitlement,"status");
        if ((approved && (!"ELIGIBLE".equals(old) || !"ELIGIBLE".equals(entitlement.get("eligibility"))))
                || (!approved && !Set.of("ELIGIBLE","PENDING_ASSESSMENT").contains(old))) throw conflict("This benefit is unavailable for that decision.");
        if (!approved) requireRemarks(request.remarks());
        String next=approved?"APPROVED":"REJECTED";
        db.sql("""
                UPDATE dhara.rehabilitation_entitlements SET status=?,approved_by=?,approved_at=CASE WHEN ? THEN now() END,
                    remarks=?,version=version+1 WHERE id=?
                """).params(next,approved?Long.valueOf(actor):null,approved,request.remarks(),id).update();
        context.audit(integer(entitlement,"application_id"),"ENTITLEMENT",id,actor,"ENTITLEMENT_"+next,old,next,request.remarks());
        return entitlement(id);
    }

    public List<Map<String,Object>> deliveries(long id) {
        entitlement(id);
        return db.sql("""
                SELECT d.*,u.full_name AS officer FROM dhara.rehabilitation_deliveries d JOIN dhara.users u ON u.id=d.delivered_by
                WHERE entitlement_id=? ORDER BY d.id DESC
                """).param(id).query().listOfRows();
    }

    @Transactional
    public Map<String,Object> deliver(long id,Delivery request) {
        long app=integer(entitlement(id),"application_id");
        stage(context.lock(app),"rr_implementation");
        return deliver(id,request,context.actor());
    }

    public Map<String,Object> deliver(long id,Delivery request,long actor) {
        var row=entitlement(id);
        LocalDate date=request.deliveredOn()==null?today():request.deliveredOn();
        var earlier=db.sql("SELECT * FROM dhara.rehabilitation_deliveries WHERE entitlement_id=? AND idempotency_key=?")
                .params(id,request.idempotencyKey().strip()).query(ROW).optional();
        if (earlier.isPresent()) {
            var existing=earlier.get();
            if (!same(request.amount(),decimal(existing,"amount")) || !same(request.quantity(),decimal(existing,"quantity"))
                    || !Objects.equals(request.evidenceVersionId(),existing.get("evidence_version_id"))
                    || (request.deliveredOn()!=null && !date.toString().equals(value(existing,"delivered_on")))) {
                throw conflict("This delivery idempotency key has different data.");
            }
            return row;
        }
        version(row,request.version());
        String old=value(row,"status");
        if (!Set.of("APPROVED","PARTIALLY_DELIVERED").contains(old)) throw conflict("Deliver only approved outstanding benefits.");
        if (date.isAfter(today())) throw bad("Delivery date cannot be in the future.");
        boolean monetary="MONETARY".equals(row.get("benefit_type"));
        BigDecimal requested=monetary?request.amount():request.quantity();
        if (requested==null || requested.signum()<=0 || (monetary?request.quantity()!=null:request.amount()!=null)) {
            throw bad("Enter a positive delivery for the appropriate benefit type.");
        }
        BigDecimal outstanding=decimal(row,monetary?"outstanding_amount":"outstanding_quantity");
        if (requested.compareTo(outstanding)>0) throw conflict("The delivery exceeds the approved remaining benefit.");
        long app=integer(row,"application_id");
        context.checkEvidence(app,request.evidenceVersionId());
        long delivery=db.sql("SELECT nextval('dhara.rehabilitation_deliveries_id_seq')").query(Long.class).single();
        db.sql("""
                INSERT INTO dhara.rehabilitation_deliveries(id,entitlement_id,reference,idempotency_key,amount,quantity,delivered_by,
                    delivered_on,evidence_version_id,remarks) VALUES (?,?,?,?,?,?,?,?,?,?)
                """).params(delivery,id,CompensationService.reference("RRD",delivery),request.idempotencyKey().strip(),request.amount(),
                request.quantity(),actor,date,request.evidenceVersionId(),request.remarks()).update();
        String next=requested.compareTo(outstanding)==0?"DELIVERED":"PARTIALLY_DELIVERED";
        db.sql("UPDATE dhara.rehabilitation_entitlements SET status=?,version=version+1 WHERE id=?").params(next,id).update();
        context.audit(app,"DELIVERY",delivery,actor,"BENEFIT_DELIVERED",old,next,request.remarks());
        return entitlement(id);
    }

    private static boolean same(BigDecimal a,BigDecimal b) { return a==null?b==null:b!=null && a.compareTo(b)==0; }

    public Map<String,Object> summary(long app) {
        var result=new LinkedHashMap<>(db.sql("""
                SELECT count(*) families,count(*) FILTER(WHERE eligibility='ELIGIBLE') eligible_families,
                  count(*) FILTER(WHERE eligibility='PENDING_ASSESSMENT') pending_families
                FROM dhara.affected_families WHERE application_id=?
                """).param(app).query().singleRow());
        result.putAll(db.sql("""
                SELECT count(*) entitlements,count(*) FILTER(WHERE e.status='DELIVERED') delivered,
                  count(*) FILTER(WHERE e.status NOT IN ('DELIVERED','REJECTED')) outstanding_entitlements,
                  COALESCE(sum(e.approved_amount) FILTER(WHERE e.status IN ('APPROVED','PARTIALLY_DELIVERED','DELIVERED','ON_HOLD')),0) approved_amount,
                  COALESCE(sum(d.paid),0) delivered_amount
                FROM dhara.affected_families f JOIN dhara.rehabilitation_entitlements e ON e.family_id=f.id
                CROSS JOIN LATERAL (SELECT COALESCE(sum(amount),0) paid FROM dhara.rehabilitation_deliveries WHERE entitlement_id=e.id) d
                WHERE f.application_id=?
                """).param(app).query().singleRow());
        result.put("outstanding_amount",decimal(result,"approved_amount").subtract(decimal(result,"delivered_amount")));
        return result;
    }
}
