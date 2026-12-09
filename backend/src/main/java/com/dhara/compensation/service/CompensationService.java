package com.dhara.compensation.service;

import com.dhara.compensation.dto.FinancialRequests.*;
import com.dhara.compensation.dto.FinancialRequests.Process;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.dhara.compensation.service.FinancialContext.*;

@Service
public class CompensationService {
    private static final Set<String> PAYABLE=Set.of("APPROVED","PARTIALLY_DISBURSED","FULLY_DISBURSED");
    private static final String APPROVED="('APPROVED','PARTIALLY_DISBURSED','FULLY_DISBURSED')";
    private static final String VALUATIONS="""
            SELECT v.*,p.id AS parcel_id,p.khasra_number,p.ulpin,p.land_use_type,i.acquisition_type,
              b.active AS current_boundary,r.rule_code,r.rule_version,
              COALESCE((SELECT sum(a.total) FROM dhara.asset_valuations a WHERE a.valuation_id=v.id),0) AS assets
            FROM dhara.land_valuations v JOIN dhara.application_land_parcels i ON i.id=v.impact_id
            JOIN dhara.land_parcels p ON p.id=i.parcel_id JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
            JOIN dhara.compensation_rules r ON r.id=v.rule_id
            """;
    private static final String AWARDS="""
            SELECT a.*,r.rule_code,r.rule_version,
              COALESCE(t.adjusted_land,0) adjusted_land,COALESCE(t.assets,0) assets,
              COALESCE(t.solatium,0) solatium,COALESCE(t.additional,0) additional,COALESCE(t.total,0) total
            FROM dhara.compensation_awards a JOIN dhara.compensation_rules r ON r.id=a.rule_id
            LEFT JOIN LATERAL (SELECT sum(adjusted_land) adjusted_land,sum(assets) assets,sum(solatium) solatium,
                    sum(additional) additional,sum(total) total FROM dhara.compensation_award_items WHERE award_id=a.id) t ON TRUE
            """;
    private static final String BENEFICIARIES="""
            SELECT e.*,a.id AS award_id,a.application_id,a.status AS award_status,a.reference AS award_reference,
                   case_row.case_number,case_row.project_name,p.khasra_number,p.ulpin,p.id AS parcel_id,
                   e.credited+paid.total AS disbursed,e.allocated-e.credited-paid.total AS outstanding,pending.total AS reserved
            FROM dhara.compensation_beneficiaries e JOIN dhara.compensation_award_items i ON i.id=e.award_item_id
            JOIN dhara.compensation_awards a ON a.id=i.award_id JOIN dhara.applications case_row ON case_row.id=a.application_id
            JOIN dhara.application_land_parcels impact ON impact.id=i.impact_id JOIN dhara.land_parcels p ON p.id=impact.parcel_id
            CROSS JOIN LATERAL (SELECT COALESCE(sum(amount),0) total FROM dhara.compensation_payments
              WHERE beneficiary_id=e.id AND status='SUCCESS') paid
            CROSS JOIN LATERAL (SELECT COALESCE(sum(amount),0) total FROM dhara.compensation_payments
              WHERE beneficiary_id=e.id AND status='PENDING') pending
            """;

    private final JdbcClient db;
    private final FinancialContext context;
    private final FinancialReports reports;
    private final ObjectMapper json;

    public CompensationService(JdbcClient db,FinancialContext context,FinancialReports reports,ObjectMapper json) {
        this.db=db;
        this.context=context;
        this.reports=reports;
        this.json=json;
    }

    public List<Map<String,Object>> rates() {
        return db.sql("""
                SELECT r.*,j.name jurisdiction FROM dhara.valuation_rates r JOIN dhara.jurisdictions j ON j.id=r.jurisdiction_id
                ORDER BY j.name,r.land_use_type,r.effective_from DESC
                """).query().listOfRows();
    }

    public List<Map<String,Object>> rules() {
        return db.sql("SELECT * FROM dhara.compensation_rules ORDER BY rule_code,rule_version DESC").query().listOfRows();
    }

    public List<Map<String,Object>> valuations(long app,boolean history) {
        return db.sql(VALUATIONS+" WHERE v.application_id=? AND (? OR (v.active AND b.active)) ORDER BY p.id,v.id DESC")
                .params(app,history).query().listOfRows();
    }

    public Map<String,Object> valuation(long id) {
        return db.sql(VALUATIONS+" WHERE v.id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Land valuation"));
    }

    public List<Map<String,Object>> assets(long id) {
        valuation(id);
        return db.sql("SELECT * FROM dhara.asset_valuations WHERE valuation_id=? ORDER BY id").param(id).query().listOfRows();
    }

    @Transactional
    public List<Map<String,Object>> calculateValuations(String reference,Calculate request) {
        long app=context.application(reference);
        String stage=context.lock(app);
        if (request.replaceValuationId()!=null && !"enquiry_valuation".equals(stage) && !"award_compensation".equals(stage)
                && !"payment".equals(stage)) throw conflict("Correct valuations during financial review or payment.");
        if (request.replaceValuationId()==null) stage(stage,"enquiry_valuation");
        return calculate(app,request,context.actor());
    }

    List<Map<String,Object>> calculate(long app,Calculate request,long actor) {
        LocalDate effective=request.effectiveDate()==null?today():request.effectiveDate();
        if (effective.isAfter(today())) throw bad("Valuation effective date cannot be in the future.");
        var rule=rule(request.ruleId(),effective);
        Map<String,Object> predecessor=null;
        if (request.replaceValuationId()!=null) {
            predecessor=valuation(request.replaceValuationId());
            if (request.version()==null) throw bad("Supply the valuation version for a correction.");
            version(predecessor,request.version());
            if (integer(predecessor,"application_id")!=app || !Boolean.TRUE.equals(predecessor.get("active"))
                    || !Boolean.TRUE.equals(predecessor.get("current_boundary"))) throw conflict("Select a current valuation for this case.");
            requireRemarks(request.remarks());
            db.sql("UPDATE dhara.land_valuations SET active=false,version=version+1 WHERE id=?")
                    .param(request.replaceValuationId()).update();
        }
        long only=predecessor==null?0:integer(predecessor,"impact_id");
        var impacts=db.sql("""
                SELECT i.id,i.affected_area_m2,p.recorded_area_hectares,p.calculated_area_m2,p.land_use_type,p.jurisdiction_id
                FROM dhara.application_land_parcels i JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                JOIN dhara.land_parcels p ON p.id=i.parcel_id
                WHERE i.application_id=? AND b.active AND (?=0 OR i.id=?)
                  AND NOT EXISTS(SELECT 1 FROM dhara.land_valuations v WHERE v.impact_id=i.id AND v.active) ORDER BY i.id
                """).params(app,only,only).query().listOfRows();
        for (var impact:impacts) {
            var rate=rate(integer(impact,"jurisdiction_id"),value(impact,"land_use_type"),effective);
            var hectares=decimal(impact,"affected_area_m2").movePointLeft(4);
            var breakdown=CompensationCalculation.calculate(hectares,decimal(rate,"rate_per_hectare"),BigDecimal.ZERO,ruleValue(rule));
            long id=db.sql("""
                    INSERT INTO dhara.land_valuations(application_id,impact_id,rate_id,rule_id,valuation_date,affected_hectares,
                      recorded_hectares,spatial_hectares,rate,multiplier,base_land,adjusted_land,status,actor_id,supersedes_id,remarks)
                    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'PENDING_REVIEW',?,?,?) RETURNING id
                    """).params(app,impact.get("id"),rate.get("id"),rule.get("id"),effective,hectares,impact.get("recorded_area_hectares"),
                    decimal(impact,"calculated_area_m2").movePointLeft(4),rate.get("rate_per_hectare"),rule.get("multiplier"),
                    breakdown.baseLand(),breakdown.adjustedLand(),actor,request.replaceValuationId(),request.remarks())
                    .query(Long.class).single();
            context.audit(app,"VALUATION",id,actor,predecessor==null?"VALUATION_CALCULATED":"VALUATION_REVISED",null,"PENDING_REVIEW",request.remarks());
        }
        var records=valuations(app,false);
        if (records.isEmpty()) throw conflict("Calculate affected parcels for the active boundary first.");
        return records;
    }

    private Map<String,Object> rate(long jurisdiction,String use,LocalDate date) {
        return db.sql("""
                WITH RECURSIVE path AS (
                  SELECT id,parent_id,0 distance FROM dhara.jurisdictions WHERE id=?
                  UNION ALL SELECT j.id,j.parent_id,path.distance+1 FROM dhara.jurisdictions j JOIN path ON j.id=path.parent_id)
                SELECT r.* FROM dhara.valuation_rates r JOIN path ON path.id=r.jurisdiction_id
                WHERE r.land_use_type=? AND r.effective_from<=? AND (r.effective_to IS NULL OR r.effective_to>=?)
                ORDER BY path.distance,r.effective_from DESC LIMIT 1
                """).params(jurisdiction,use,date,date).query(ROW).optional().orElseThrow(() -> missing("Effective demonstration valuation rate"));
    }

    private Map<String,Object> rule(Long id,LocalDate date) {
        return db.sql("""
                SELECT * FROM dhara.compensation_rules WHERE (CAST(:id AS bigint) IS NULL OR id=:id)
                  AND effective_from<=:date AND (effective_to IS NULL OR effective_to>=:date)
                  AND (CAST(:id AS bigint) IS NOT NULL OR rule_code='DEMO_RURAL')
                ORDER BY rule_version DESC LIMIT 1
                """).param("id",id).param("date",date).query(ROW).optional().orElseThrow(() -> missing("Effective compensation rule"));
    }

    private static CompensationCalculation.Rule ruleValue(Map<String,Object> rule) {
        return new CompensationCalculation.Rule(decimal(rule,"multiplier"),decimal(rule,"solatium_percent"),
                value(rule,"solatium_base"),decimal(rule,"additional_percent"),value(rule,"additional_base"),value(rule,"allocation_rule"));
    }

    @Transactional
    public Map<String,Object> reviewValuation(long id,Review request,boolean verify) {
        long app=integer(valuation(id),"application_id");
        String stage=context.lock(app);
        if (!Set.of("enquiry_valuation","award_compensation","payment").contains(stage)) throw conflict("Review valuations during the financial workflow stages.");
        return reviewValuation(id,request,verify,context.actor());
    }

    Map<String,Object> reviewValuation(long id,Review request,boolean verify,long actor) {
        var valuation=valuation(id);
        version(valuation,request.version());
        pendingValuation(valuation);
        if (!verify) requireRemarks(request.remarks());
        String state=verify?"VERIFIED":"REJECTED";
        db.sql("UPDATE dhara.land_valuations SET status=?,remarks=?,reviewed_by=?,version=version+1 WHERE id=?")
                .params(state,request.remarks(),actor,id).update();
        context.audit(integer(valuation,"application_id"),"VALUATION",id,actor,"VALUATION_"+state,"PENDING_REVIEW",state,request.remarks());
        return valuation(id);
    }

    private void pendingValuation(Map<String,Object> row) {
        if (!"PENDING_REVIEW".equals(row.get("status")) || !Boolean.TRUE.equals(row.get("active"))
                || !Boolean.TRUE.equals(row.get("current_boundary"))) throw conflict("This valuation version is no longer pending review.");
    }

    @Transactional
    public Map<String,Object> addAsset(long id,Asset request) {
        long app=integer(valuation(id),"application_id");
        String stage=context.lock(app);
        if (!Set.of("enquiry_valuation","award_compensation","payment").contains(stage)) throw conflict("Record assets during valuation or formal financial revision.");
        return addAsset(id,request,context.actor());
    }

    Map<String,Object> addAsset(long id,Asset request,long actor) {
        var valuation=valuation(id);
        version(valuation,request.version());
        pendingValuation(valuation);
        long app=integer(valuation,"application_id");
        context.checkEvidence(app,request.evidenceVersionId());
        long asset=db.sql("""
                INSERT INTO dhara.asset_valuations(valuation_id,asset_type,description,quantity,unit,unit_value,total,evidence_version_id,actor_id)
                VALUES(?,?,?,?,?,?,?,?,?) RETURNING id
                """).params(id,request.assetType().name(),request.description().strip(),request.quantity(),request.unit().strip(),
                request.unitValue(),CompensationCalculation.money(request.quantity().multiply(request.unitValue())),request.evidenceVersionId(),actor)
                .query(Long.class).single();
        db.sql("UPDATE dhara.land_valuations SET version=version+1 WHERE id=?").param(id).update();
        context.audit(app,"ASSET",asset,actor,"ASSET_RECORDED",null,"PENDING_REVIEW",null);
        return valuation(id);
    }

    public List<Map<String,Object>> awards(long app) {
        return db.sql(AWARDS+" WHERE a.application_id=? ORDER BY a.id DESC").param(app).query().listOfRows();
    }

    public Map<String,Object> award(long id) {
        return db.sql(AWARDS+" WHERE a.id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Compensation award"));
    }

    public List<Map<String,Object>> awardItems(long id) {
        award(id);
        return db.sql("""
                SELECT i.id,i.valuation_id,i.impact_id,i.base_land,i.adjusted_land,i.assets,i.solatium,i.additional,i.total,
                      (i.snapshot - 'ownership')::text AS calculation_snapshot,p.khasra_number,p.ulpin
                FROM dhara.compensation_award_items i JOIN dhara.application_land_parcels impact ON impact.id=i.impact_id
                JOIN dhara.land_parcels p ON p.id=impact.parcel_id WHERE i.award_id=? ORDER BY p.id
                """).param(id).query().listOfRows();
    }

    public List<Map<String,Object>> beneficiaries(long award) {
        award(award);
        return db.sql(BENEFICIARIES+" WHERE a.id=? ORDER BY p.id,e.land_owner_id").param(award).query().listOfRows();
    }

    public Map<String,Object> beneficiary(long id) {
        return db.sql(BENEFICIARIES+" WHERE e.id=?").param(id).query(ROW).optional().orElseThrow(() -> missing("Compensation beneficiary"));
    }

    public List<Map<String,Object>> mine() {
        long actor=context.actor();
        return db.sql(BENEFICIARIES+" JOIN dhara.grievance_landowner_users citizen ON citizen.land_owner_id=e.land_owner_id"+
                " WHERE citizen.user_id=? AND a.status IN "+APPROVED+" ORDER BY a.id DESC,p.id").param(actor).query().listOfRows();
    }

    public List<Map<String,Object>> calculation(long app) {
        var results=new ArrayList<Map<String,Object>>();
        for (var valuation:valuations(app,false)) {
            var breakdown=breakdown(valuation);
            var row=new LinkedHashMap<>(valuation);
            row.put("solatium",breakdown.solatium());
            row.put("additional",breakdown.additional());
            row.put("total",breakdown.total());
            results.add(row);
        }
        return results;
    }

    private CompensationCalculation.Breakdown breakdown(Map<String,Object> v) {
        var rule=db.sql("SELECT * FROM dhara.compensation_rules WHERE id=?").param(v.get("rule_id")).query().singleRow();
        return CompensationCalculation.calculate(decimal(v,"affected_hectares"),decimal(v,"rate"),decimal(v,"assets"),ruleValue(rule));
    }

    @Transactional
    public Map<String,Object> generate(String reference,Award request) {
        long app=context.application(reference);
        stage(context.lock(app),"award_compensation");
        return createAward(app,context.actor(),null,null,request.remarks(),true);
    }

    Map<String,Object> createAward(long app,long actor,Long previous,String seed,String remarks,boolean verified) {
        if (db.sql("SELECT EXISTS(SELECT 1 FROM dhara.compensation_awards WHERE application_id=? AND status IN ('DRAFT','PENDING_REVIEW'))")
                .param(app).query(Boolean.class).single()) throw conflict("Resolve the existing draft award before generating another.");
        if (previous==null && db.sql("SELECT EXISTS(SELECT 1 FROM dhara.compensation_awards WHERE application_id=? AND status IN "+APPROVED+")")
                .param(app).query(Boolean.class).single()) throw conflict("Use a formal revision for the existing approved award.");
        var valuations=valuations(app,false);
        if (valuations.isEmpty() || valuations.size()!=activeImpactCount(app)
                || (verified && valuations.stream().anyMatch(row -> !"VERIFIED".equals(row.get("status"))))) {
            throw conflict("Complete the required current parcel valuations before generating an award.");
        }
        long ruleId=integer(valuations.getFirst(),"rule_id");
        if (valuations.stream().anyMatch(row -> integer(row,"rule_id")!=ruleId)) throw conflict("Use one rule version across the case award.");
        var rule=db.sql("SELECT * FROM dhara.compensation_rules WHERE id=?").param(ruleId).query().singleRow();
        long id=next("compensation_awards");
        String ref=reference("AWD",id);
        db.sql("""
                INSERT INTO dhara.compensation_awards(id,application_id,reference,rule_id,supersedes_id,seed_key,status,generated_by,remarks)
                VALUES(?,?,?,?,?,?,'DRAFT',?,?)
                """).params(id,app,ref,ruleId,previous,seed,actor,remarks).update();
        for (var v:valuations) {
            long valuationId=integer(v,"id");
            var breakdown=CompensationCalculation.calculate(decimal(v,"affected_hectares"),decimal(v,"rate"),decimal(v,"assets"),ruleValue(rule));
            var owners=db.sql("""
                    SELECT o.id AS ownership_id,o.land_owner_id,o.ownership_share,l.full_name,l.owner_type
                    FROM dhara.parcel_ownerships o JOIN dhara.land_owners l ON l.id=o.land_owner_id
                    WHERE o.parcel_id=? ORDER BY o.land_owner_id
                    """).param(v.get("parcel_id")).query().listOfRows();
            var shares=owners.stream().map(owner -> decimal(owner,"ownership_share")).toList();
            var allocation=CompensationCalculation.allocate(breakdown.total(),shares,value(rule,"allocation_rule"));
            String snapshot=snapshot(v,rule,assets(valuationId),owners);
            long item=db.sql("""
                    INSERT INTO dhara.compensation_award_items(award_id,valuation_id,impact_id,base_land,adjusted_land,assets,solatium,additional,snapshot)
                    VALUES (?,?,?,?,?,?,?,?,CAST(? AS jsonb)) RETURNING id
                    """).params(id,valuationId,v.get("impact_id"),breakdown.baseLand(),breakdown.adjustedLand(),breakdown.assets(),
                    breakdown.solatium(),breakdown.additional(),snapshot).query(Long.class).single();
            for (int index=0;index<owners.size();index++) {
                var owner=owners.get(index);
                db.sql("""
                        INSERT INTO dhara.compensation_beneficiaries(award_item_id,land_owner_id,ownership_id,owner_name,ownership_share,allocated)
                        VALUES (?,?,?,?,?,?)
                        """).params(item,owner.get("land_owner_id"),owner.get("ownership_id"),owner.get("full_name"),
                        owner.get("ownership_share"),allocation.get(index)).update();
            }
        }
        context.audit(app,"AWARD",id,actor,"AWARD_GENERATED",null,"DRAFT",remarks);
        awardReport(id,"DRAFT");
        return award(id);
    }

    private String snapshot(Map<String,Object> v,Map<String,Object> rule,List<Map<String,Object>> assets,List<Map<String,Object>> owners) {
        try {
            return json.writeValueAsString(Map.of("valuation",v,"rule",rule,"assets",assets,"ownership",owners));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Could not serialize the demonstration calculation.",exception);
        }
    }

    @Transactional
    public Map<String,Object> awardDecision(long id,Review request,String decision) {
        long app=integer(award(id),"application_id");
        String stage=context.lock(app);
        if (!"award_compensation".equals(stage) && !("payment".equals(stage) && award(id).get("supersedes_id")!=null)) {
            throw conflict("Use the award stage or a formal replacement at Payment Disbursement.");
        }
        return decideAward(id,request,decision,context.actor());
    }

    Map<String,Object> decideAward(long id,Review request,String decision,long actor) {
        var award=award(id);
        version(award,request.version());
        String old=value(award,"status");
        long app=integer(award,"application_id");
        if (!("SUBMITTED".equals(decision)?"DRAFT".equals(old):"PENDING_REVIEW".equals(old))) {
            throw conflict("This award action is unavailable in its current status.");
        }
        String next=switch (decision) {
            case "SUBMITTED" -> "PENDING_REVIEW";
            case "APPROVED" -> "APPROVED";
            case "REJECTED" -> "REJECTED";
            default -> throw bad("Unsupported award action.");
        };
        if ("REJECTED".equals(next)) requireRemarks(request.remarks());
        else validateAward(id,app);
        if ("APPROVED".equals(next)) {
            if (award.get("supersedes_id") instanceof Number previous) applyCredits(previous.longValue(),id,app,actor);
            db.sql("UPDATE dhara.compensation_awards SET approved_by=?,approved_at=now() WHERE id=?").params(actor,id).update();
        }
        db.sql("UPDATE dhara.compensation_awards SET status=?,remarks=?,version=version+1 WHERE id=?")
                .params(next,request.remarks(),id).update();
        context.audit(app,"AWARD",id,actor,"AWARD_"+decision,old,next,request.remarks());
        if ("APPROVED".equals(next)) {
            raiseFundingFloor(app,id,actor,decimal(award,"total"));
            awardReport(id,next);
        }
        return award(id);
    }

    private void raiseFundingFloor(long app,long award,long actor,BigDecimal liability) {
        var balance=funds(app);
        if (decimal(balance,"required_deposit").compareTo(liability)>=0) return;
        BigDecimal paidIn=decimal(balance,"deposited");
        String status=paidIn.signum()==0?"PENDING":"PARTIAL";
        db.sql("""
                UPDATE dhara.application_deposits SET required_amount=?,status=?,version=version+1 WHERE application_id=?
                """).params(liability,status,app).update();
        context.audit(app,"AWARD",award,actor,"SIMULATED_FUNDING_TARGET_RAISED",value(balance,"deposit_status"),status,
                "Previous deposit target INR "+balance.get("required_deposit")+"; approved funding floor INR "+liability+
                        ". Prior deposits and payment records were carried forward.");
    }

    private long activeImpactCount(long app) {
        return db.sql("""
                SELECT count(*) FROM dhara.application_land_parcels p JOIN dhara.acquisition_boundaries b ON b.id=p.acquisition_boundary_id
                WHERE b.active AND p.application_id=?
                """).param(app).query(Long.class).single();
    }

    private void validateAward(long id,long app) {
        if (awardItems(id).size()!=activeImpactCount(app) || db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.compensation_award_items i JOIN dhara.land_valuations v ON v.id=i.valuation_id
                 JOIN dhara.application_land_parcels p ON p.id=i.impact_id JOIN dhara.acquisition_boundaries b ON b.id=p.acquisition_boundary_id
                 WHERE i.award_id=? AND (NOT v.active OR NOT b.active OR b.status<>'VERIFIED' OR v.status<>'VERIFIED'
                  OR i.total<>(SELECT COALESCE(sum(x.allocated),0) FROM dhara.compensation_beneficiaries x WHERE x.award_item_id=i.id)
                  OR EXISTS(SELECT 1 FROM dhara.compensation_beneficiaries x JOIN dhara.parcel_ownerships current_share ON current_share.id=x.ownership_id
                       WHERE x.award_item_id=i.id AND (x.ownership_share<>current_share.ownership_share OR x.land_owner_id<>current_share.land_owner_id))
                  OR (SELECT count(*) FROM dhara.compensation_beneficiaries x WHERE x.award_item_id=i.id)
                       <>(SELECT count(*) FROM dhara.parcel_ownerships current_share WHERE current_share.parcel_id=p.parcel_id)))
                """).param(id).query(Boolean.class).single()) {
            throw conflict("An award requires verified GIS and current, verified valuations with reconciled ownership allocations.");
        }
    }

    @Transactional
    public Map<String,Object> revise(long id,Review request) {
        long app=integer(award(id),"application_id");
        if (!Set.of("award_compensation","payment").contains(context.lock(app))) throw conflict("Revise an award during the award or payment stage.");
        var old=award(id);
        version(old,request.version());
        requireRemarks(request.remarks());
        if (!PAYABLE.contains(value(old,"status")) && !"REJECTED".equals(old.get("status"))) throw conflict("An approved or rejected award can be revised.");
        Long predecessor=PAYABLE.contains(value(old,"status"))?Long.valueOf(id):(Long)old.get("supersedes_id");
        return createAward(app,context.actor(),predecessor,null,request.remarks(),true);
    }

    private void applyCredits(long previous,long replacement,long app,long actor) {
        var old=award(previous);
        if (!PAYABLE.contains(value(old,"status"))) throw conflict("The original award is no longer the current approved award.");
        var rows=beneficiaries(replacement);
        for (var paid:beneficiaries(previous)) {
            if (decimal(paid,"reserved").signum()>0) throw conflict("Process or cancel pending payments before approving a replacement.");
            var match=rows.stream().filter(r -> r.get("parcel_id").equals(paid.get("parcel_id"))
                    && r.get("land_owner_id").equals(paid.get("land_owner_id"))).findFirst();
            if (decimal(paid,"disbursed").signum()>0 && (match.isEmpty() ||
                    decimal(match.get(),"allocated").compareTo(decimal(paid,"disbursed"))<0)) {
                throw conflict("A replacement must preserve and cover prior payments to each parcel beneficiary.");
            }
            if (match.isPresent()) db.sql("""
                    UPDATE dhara.compensation_beneficiaries SET credited=?,held=?,hold_grievance_id=?,hold_remarks=? WHERE id=?
                    """).params(paid.get("disbursed"),paid.get("held"),paid.get("hold_grievance_id"),paid.get("hold_remarks"),match.get().get("id")).update();
        }
        db.sql("UPDATE dhara.compensation_awards SET status='SUPERSEDED',version=version+1 WHERE id=?").param(previous).update();
        context.audit(app,"AWARD",previous,actor,"AWARD_SUPERSEDED",value(old,"status"),"SUPERSEDED","Prior payments were retained.");
    }

    private void awardReport(long id,String state) {
        var award=award(id);
        var body=new StringBuilder("Award: "+award.get("reference")+"\nRule: "+award.get("rule_code")+" version "+award.get("rule_version")+
                "\nAdjusted land: INR "+award.get("adjusted_land")+" | Assets: "+award.get("assets")+"\nSolatium: INR "+award.get("solatium")+
                " | Additional: "+award.get("additional")+" | Total compensation: INR "+award.get("total")+"\n\n");
        for (var item:awardItems(id)) body.append("Khasra ").append(item.get("khasra_number")).append(" | ").append(item.get("ulpin"))
                .append(" | adjusted land ").append(item.get("adjusted_land")).append(" | asset ").append(item.get("assets"))
                .append(" | solatium ").append(item.get("solatium")).append(" | additional ").append(item.get("additional"))
                .append(" | INR ").append(item.get("total")).append('\n');
        reports.save(integer(award,"application_id"),id,"AWARD",integer(award,"version"),award.get("reference")+".pdf","Compensation award",state,body.toString());
    }

    @Transactional
    public Map<String,Object> hold(long id,Hold request,boolean held) {
        long app=integer(beneficiary(id),"application_id");
        context.lock(app);
        var beneficiary=beneficiary(id);
        version(beneficiary,request.version());
        if (Boolean.valueOf(held).equals(beneficiary.get("held"))) throw conflict("The allocation already has that hold state.");
        if ("SUPERSEDED".equals(beneficiary.get("award_status")) || "REJECTED".equals(beneficiary.get("award_status"))) {
            throw conflict("A historical allocation cannot be changed.");
        }
        if (request.grievanceId()!=null && !db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.grievances WHERE application_id=? AND id=?
                  AND (parcel_id IS NULL OR parcel_id=?) AND category_code IN
                   ('LAND_MEASUREMENT_DISPUTE','LAND_OWNERSHIP_DISPUTE','COMPENSATION_DISPUTE','PAYMENT_GRIEVANCE','REHABILITATION_GRIEVANCE'))
                """).params(app,request.grievanceId(),beneficiary.get("parcel_id")).query(Boolean.class).single()) {
            throw bad("Link a relevant case or parcel grievance.");
        }
        db.sql("UPDATE dhara.compensation_beneficiaries SET held=?,hold_grievance_id=?,hold_remarks=?,version=version+1 WHERE id=?")
                .params(held,held?request.grievanceId():null,request.remarks(),id).update();
        context.audit(app,"BENEFICIARY",id,context.actor(),held?"ALLOCATION_HELD":"ALLOCATION_RELEASED",null,null,request.remarks());
        return beneficiary(id);
    }

    public List<Map<String,Object>> payments(long id) {
        beneficiary(id);
        return db.sql("SELECT * FROM dhara.compensation_payments WHERE beneficiary_id=? ORDER BY id DESC").param(id).query().listOfRows();
    }

    public List<Map<String,Object>> casePayments(long app) {
        return db.sql("""
                SELECT p.id,p.reference,p.status,p.amount,p.method,p.initiated_at,p.processed_at,p.failure_reason,p.retries_id,a.reference award_reference
                FROM dhara.compensation_payments p JOIN dhara.compensation_beneficiaries b ON b.id=p.beneficiary_id
                JOIN dhara.compensation_award_items i ON i.id=b.award_item_id JOIN dhara.compensation_awards a ON a.id=i.award_id
                WHERE a.application_id=? ORDER BY p.id DESC LIMIT 500
                """).param(app).query().listOfRows();
    }

    public Map<String,Object> payment(long id) {
        return db.sql("SELECT * FROM dhara.compensation_payments WHERE id=?").param(id).query(ROW).optional()
                .orElseThrow(() -> missing("Simulated payment"));
    }

    @Transactional
    public Map<String,Object> initiate(long id,Payment request) {
        long app=integer(beneficiary(id),"application_id");
        stage(context.lock(app),"payment");
        return initiate(id,request,context.actor(),null);
    }

    Map<String,Object> initiate(long id,Payment request,long actor,Long retry) {
        var previous=db.sql("SELECT * FROM dhara.compensation_payments WHERE beneficiary_id=? AND idempotency_key=?")
                .params(id,request.idempotencyKey().strip()).query(ROW).optional();
        if (previous.isPresent()) {
            var existing=previous.get();
            if (decimal(existing,"amount").compareTo(request.amount())!=0 || !request.method().name().equals(existing.get("method"))
                    || !Objects.equals(retry,existing.get("retries_id"))) throw conflict("The payment idempotency key has a different request.");
            return existing;
        }
        var beneficiary=beneficiary(id);
        payable(beneficiary);
        BigDecimal amount=CompensationCalculation.money(request.amount());
        if (amount.signum()<=0) throw bad("Enter a positive simulated payment amount.");
        long app=integer(beneficiary,"application_id");
        if (amount.compareTo(decimal(beneficiary,"outstanding").subtract(decimal(beneficiary,"reserved")))>0) {
            throw conflict("The simulated amount exceeds the unreserved beneficiary balance.");
        }
        var funds=funds(app);
        if (amount.compareTo(decimal(funds,"available").subtract(decimal(funds,"reserved")))>0) throw conflict("Insufficient eligible simulated funds.");
        long payment=next("compensation_payments");
        db.sql("""
                INSERT INTO dhara.compensation_payments(id,beneficiary_id,reference,idempotency_key,retries_id,amount,method,status,initiated_by)
                VALUES (?,?,?,?,?,?,?,'PENDING',?)
                """).params(payment,id,reference("PAY",payment),request.idempotencyKey().strip(),retry,amount,request.method().name(),actor).update();
        context.audit(app,"PAYMENT",payment,actor,retry==null?"PAYMENT_INITIATED":"PAYMENT_RETRIED",null,"PENDING",null);
        return payment(payment);
    }

    @Transactional
    public Map<String,Object> process(long id,Process request) {
        long app=integer(beneficiary(integer(payment(id),"beneficiary_id")),"application_id");
        stage(context.lock(app),"payment");
        return process(id,request,context.actor());
    }

    Map<String,Object> process(long id,Process request,long actor) {
        var row=payment(id);
        version(row,request.version());
        if (!"PENDING".equals(row.get("status"))) throw conflict("Only pending simulated payments can be processed.");
        var beneficiary=beneficiary(integer(row,"beneficiary_id"));
        long app=integer(beneficiary,"application_id");
        boolean success=request.result()==Result.SUCCESS;
        if (request.result()==Result.FAILED) requireRemarks(request.reason());
        if (success) {
            payable(beneficiary);
            if (decimal(row,"amount").compareTo(decimal(beneficiary,"outstanding"))>0) throw conflict("The payment exceeds the current outstanding amount.");
            if (decimal(row,"amount").compareTo(decimal(funds(app),"available"))>0) throw conflict("Insufficient eligible simulated funds.");
        }
        String state=request.result().name();
        db.sql("""
                UPDATE dhara.compensation_payments SET status=?,processed_by=?,processed_at=now(),failure_reason=?,version=version+1 WHERE id=?
                """).params(state,actor,request.reason(),id).update();
        context.audit(app,"PAYMENT",id,actor,"PAYMENT_"+state,"PENDING",state,request.reason());
        if (success) {
            updateAwardDisbursement(integer(beneficiary,"award_id"));
            String ref=value(row,"reference");
            reports.save(app,id,"RECEIPT",1,ref+".pdf","Simulated compensation payment receipt","SUCCESS",
                    "Payment: "+ref+"\nAward: "+beneficiary.get("award_reference")+"\nSynthetic beneficiary: "+beneficiary.get("owner_name")+
                    "\nKhasra: "+beneficiary.get("khasra_number")+"\nAmount: INR "+row.get("amount")+"\nMethod: "+row.get("method"));
        }
        return payment(id);
    }

    @Transactional
    public Map<String,Object> retry(long id,Retry request) {
        var earlier=payment(id);
        long beneficiary=integer(earlier,"beneficiary_id");
        stage(context.lock(integer(beneficiary(beneficiary),"application_id")),"payment");
        earlier=payment(id);
        version(earlier,request.version());
        if (!"FAILED".equals(earlier.get("status"))) throw conflict("Only failed simulated payments can be retried.");
        boolean other=db.sql("SELECT EXISTS(SELECT 1 FROM dhara.compensation_payments WHERE retries_id=? AND idempotency_key<>?)")
                .params(id,request.idempotencyKey().strip()).query(Boolean.class).single();
        if (other) throw conflict("This failed attempt already has a recorded retry.");
        return initiate(beneficiary,new Payment(request.idempotencyKey(),decimal(earlier,"amount"),Method.valueOf(value(earlier,"method"))),context.actor(),id);
    }

    private void payable(Map<String,Object> row) {
        if (!PAYABLE.contains(value(row,"award_status"))) throw conflict("Payments require the current approved award.");
        if (Boolean.TRUE.equals(row.get("held"))) throw conflict("This beneficiary allocation is on hold.");
    }

    private void updateAwardDisbursement(long award) {
        var rows=beneficiaries(award);
        String state=rows.stream().allMatch(row -> decimal(row,"outstanding").signum()==0)?"FULLY_DISBURSED":"PARTIALLY_DISBURSED";
        db.sql("UPDATE dhara.compensation_awards SET status=?,version=version+1 WHERE id=?").params(state,award).update();
    }

    private Map<String,Object> funds(long app) {
        return db.sql("""
                SELECT d.required_amount AS required_deposit,d.deposited_amount AS deposited,d.status AS deposit_status,
                    ledger.paid,ledger.reserved,GREATEST(d.deposited_amount-ledger.paid,0) AS available
                FROM dhara.application_deposits d CROSS JOIN LATERAL (
                    SELECT COALESCE(sum(p.amount) FILTER(WHERE p.status='SUCCESS'),0) paid,
                           COALESCE(sum(p.amount) FILTER(WHERE p.status='PENDING'),0) reserved
                    FROM dhara.compensation_payments p JOIN dhara.compensation_beneficiaries e ON e.id=p.beneficiary_id
                    JOIN dhara.compensation_award_items i ON i.id=e.award_item_id JOIN dhara.compensation_awards a ON a.id=i.award_id
                    WHERE a.application_id=d.application_id
                ) ledger WHERE d.application_id=?
                """).param(app).query(ROW).optional().orElseThrow(() -> missing("Acquisition deposit"));
    }

    public Map<String,Object> summary(long app) {
        var result=new LinkedHashMap<>(funds(app));
        var awards=awards(app);
        var current=awards.stream().filter(a -> PAYABLE.contains(value(a,"status"))).findFirst();
        var draft=awards.stream().filter(a -> Set.of("DRAFT","PENDING_REVIEW").contains(value(a,"status"))).findFirst();
        result.put("estimated",draft.or(() -> current).map(row -> row.get("total")).orElse(BigDecimal.ZERO));
        result.put("approved",current.map(row -> row.get("total")).orElse(BigDecimal.ZERO));
        result.put("outstanding",current.map(row -> beneficiaries(integer(row,"id")).stream()
                .map(beneficiary -> decimal(beneficiary,"outstanding")).reduce(BigDecimal.ZERO,BigDecimal::add)).orElse(BigDecimal.ZERO));
        result.put("currency","INR");
        return result;
    }

    public List<Map<String,Object>> relatedGrievances(long app) {
        return db.sql("""
                SELECT reference,title,status,category_code,parcel_id FROM dhara.grievances WHERE application_id=? AND category_code IN
                    ('LAND_MEASUREMENT_DISPUTE','LAND_OWNERSHIP_DISPUTE','COMPENSATION_DISPUTE','PAYMENT_GRIEVANCE','REHABILITATION_GRIEVANCE')
                ORDER BY id DESC LIMIT 100
                """).param(app).query().listOfRows();
    }

    public List<Map<String,Object>> history(long app,int page,int size) {
        return db.sql("""
                SELECT l.*,u.full_name actor FROM dhara.compensation_activity_logs l JOIN dhara.users u ON u.id=l.actor_id
                WHERE l.application_id=? ORDER BY l.id DESC LIMIT ? OFFSET ?
                """).params(app,size,(long)page*size).query().listOfRows();
    }

    long next(String table) {
        return switch (table) {
            case "compensation_awards" -> db.sql("SELECT nextval('dhara.compensation_awards_id_seq')").query(Long.class).single();
            case "compensation_payments" -> db.sql("SELECT nextval('dhara.compensation_payments_id_seq')").query(Long.class).single();
            default -> throw new IllegalArgumentException("Unsupported financial sequence.");
        };
    }

    public static String reference(String prefix,long id) { return "DHARA-DEMO-%s-%d-%06d".formatted(prefix,today().getYear(),id); }
}
