package com.dhara.compensation.service;

import com.dhara.rehabilitation.service.RehabilitationService;
import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import static com.dhara.compensation.service.FinancialContext.*;

@Component
public class FinancialPrerequisites {
    private final JdbcClient db;
    private final CompensationService compensation;
    private final RehabilitationService rehabilitation;

    public FinancialPrerequisites(JdbcClient db,CompensationService compensation,RehabilitationService rehabilitation) {
        this.db=db;
        this.compensation=compensation;
        this.rehabilitation=rehabilitation;
    }

    public List<String> pending(long app,String stage) {
        return switch (stage) {
            case "enquiry_valuation" -> valuations(app);
            case "award_compensation" -> hasAward(app)?List.of():List.of("Approve a reconciled demonstration compensation award.");
            case "payment","possession_execution" -> disbursement(app);
            case "rr_implementation" -> rehabilitation(app);
            default -> List.of();
        };
    }

    private List<String> valuations(long app) {
        boolean complete=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.acquisition_boundaries b WHERE b.application_id=:app AND b.active AND b.status='VERIFIED'
                  AND EXISTS(SELECT 1 FROM dhara.application_land_parcels i WHERE i.acquisition_boundary_id=b.id)
                  AND NOT EXISTS(SELECT 1 FROM dhara.application_land_parcels i WHERE i.acquisition_boundary_id=b.id
                    AND (NOT EXISTS(SELECT 1 FROM dhara.land_valuations v WHERE v.impact_id=i.id AND v.active AND v.status='VERIFIED')
                      OR 100<>(SELECT COALESCE(sum(ownership_share),0) FROM dhara.parcel_ownerships o WHERE o.parcel_id=i.parcel_id))))
                """).param("app",app).query(Boolean.class).single();
        if (complete) return List.of();
        long remaining=db.sql("""
                SELECT count(*) FROM dhara.application_land_parcels i JOIN dhara.acquisition_boundaries b ON b.id=i.acquisition_boundary_id
                WHERE b.active AND i.application_id=? AND NOT EXISTS (
                  SELECT 1 FROM dhara.land_valuations v WHERE v.impact_id=i.id AND v.active AND v.status='VERIFIED')
                """).param(app).query(Long.class).single();
        return List.of("Verify the active GIS boundary, ownership shares and all parcel valuations including recorded assets. "
                + remaining + " current parcel valuations remain unverified.");
    }

    private boolean hasAward(long app) {
        return db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.compensation_awards WHERE application_id=?
                  AND status IN ('APPROVED','PARTIALLY_DISBURSED','FULLY_DISBURSED'))
                """).param(app).query(Boolean.class).single();
    }

    private List<String> disbursement(long app) {
        if (!hasAward(app)) return List.of("Approve a reconciled demonstration compensation award.");
        var summary=compensation.summary(app);
        var pending=new ArrayList<String>();
        if (decimal(summary,"outstanding").signum()>0 || decimal(summary,"reserved").signum()>0) {
            pending.add("Reconcile and complete the required simulated compensation disbursements.");
        }
        if (decimal(summary,"deposited").compareTo(decimal(summary,"required_deposit"))<0) {
            pending.add("Complete the acquisition cost deposit.");
        }
        return pending;
    }

    private List<String> rehabilitation(long app) {
        var summary=rehabilitation.summary(app);
        var pending=new ArrayList<String>();
        if (integer(summary,"families")==0 || integer(summary,"pending_families")>0) {
            pending.add("Assess affected families for demonstration rehabilitation eligibility.");
        }
        boolean partial=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.affected_families f WHERE f.application_id=? AND f.eligibility='ELIGIBLE'
                 AND NOT EXISTS(SELECT 1 FROM dhara.rehabilitation_entitlements e WHERE e.family_id=f.id AND e.status='DELIVERED'))
                """).param(app).query(Boolean.class).single();
        if (partial || integer(summary,"outstanding_entitlements")>0) pending.add("Approve and record delivery of the required rehabilitation benefits.");
        return pending;
    }
}
