package com.dhara.compensation.service;

import com.dhara.application.service.ApplicationService;
import com.dhara.common.exception.*;
import com.dhara.user.context.DemoUserContext;
import com.dhara.workflow.repository.WorkflowInstanceRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import org.springframework.jdbc.core.ColumnMapRowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class FinancialContext {
    public static final ColumnMapRowMapper ROW=new ColumnMapRowMapper();
    private final JdbcClient db;
    private final ApplicationService applications;
    private final WorkflowInstanceRepository workflows;
    private final DemoUserContext users;

    public FinancialContext(JdbcClient db,ApplicationService applications,WorkflowInstanceRepository workflows,DemoUserContext users) {
        this.db=db;
        this.applications=applications;
        this.workflows=workflows;
        this.users=users;
    }

    public long application(String reference) { return applications.resolveId(reference); }
    public long actor() { return users.requireUser().id(); }
    public static LocalDate today() { return LocalDate.now(ZoneId.of("Asia/Kolkata")); }
    public String lock(long app) {
        var workflow=workflows.findForChange(app).orElseThrow(() -> bad("Select a submitted acquisition case."));
        return "ACTIVE".equals(workflow.getStatus().name())?workflow.getCurrentStage().getCode():"";
    }
    public static void stage(String actual,String required) {
        if (!required.equals(actual)) throw conflict("This financial action requires the active "+required.replace('_',' ')+" stage.");
    }
    public void audit(long app,String kind,long id,long actor,String action,String before,String after,String remarks) {
        db.sql("""
                INSERT INTO dhara.compensation_activity_logs(application_id,entity_type,entity_id,actor_id,action,previous_status,new_status,remarks)
                VALUES (?,?,?,?,?,?,?,?)
                """).params(app,kind,id,actor,action,before,after,remarks).update();
    }
    public void checkEvidence(long app,Long version) {
        if (version==null) return;
        if (!db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.document_versions v JOIN dhara.documents d ON d.id=v.document_id
                  WHERE d.application_id=? AND v.id=?)
                """).params(app,version).query(Boolean.class).single()) throw bad("Choose a document version from this case.");
    }
    public static void version(Map<String,Object> row,long expected) {
        if (integer(row,"version")!=expected) throw conflict("This record has changed. Reload it before retrying.");
    }
    public static long integer(Map<String,Object> row,String key) { return ((Number)row.get(key)).longValue(); }
    public static BigDecimal decimal(Map<String,Object> row,String key) { return (BigDecimal)row.get(key); }
    public static String value(Map<String,Object> row,String key) { return java.util.Objects.toString(row.get(key),""); }
    public static void requireRemarks(String remarks) {
        if (remarks==null || remarks.isBlank()) throw bad("Enter remarks for this financial decision.");
    }
    public static InvalidRequestException bad(String message) { return new InvalidRequestException(message); }
    public static BusinessRuleException conflict(String message) { return new BusinessRuleException(message); }
    public static ResourceNotFoundException missing(String kind) { return new ResourceNotFoundException(kind+" not found."); }
}
