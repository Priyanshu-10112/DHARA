package com.dhara.grievance.service;

import java.util.ArrayList;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class GrievancePrerequisites {
    private final JdbcClient db;
    private final GrievanceDeadlineService calendar;

    public GrievancePrerequisites(JdbcClient db,GrievanceDeadlineService calendar) {
        this.db=db;
        this.calendar=calendar;
    }

    public List<String> pending(long applicationId,String stage) {
        if (!"objections_hearing".equals(stage)) return List.of();
        var messages=new ArrayList<String>();
        boolean published=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.notices n JOIN dhara.notice_publications p
                  ON p.notice_id=n.id AND p.version=n.current_version
                  WHERE n.application_id=:app AND n.status='PUBLISHED' AND n.type_code='PRELIMINARY_ACQUISITION_NOTIFICATION'
                    AND p.channel='DHARA_PUBLIC_PORTAL' AND p.effective_date<=:today AND p.objection_deadline IS NOT NULL)
                """).param("app",applicationId).param("today",calendar.today()).query(Boolean.class).single();
        if (!published) messages.add("Publish an effective preliminary notice with a demonstration objection deadline.");
        boolean open=db.sql("""
                SELECT EXISTS(SELECT 1 FROM dhara.notices n JOIN dhara.notice_publications p
                  ON p.notice_id=n.id AND p.version=n.current_version
                  WHERE n.application_id=:app AND n.status='PUBLISHED' AND p.channel='DHARA_PUBLIC_PORTAL'
                    AND p.objection_deadline>=:today)
                """).param("app",applicationId).param("today",calendar.today()).query(Boolean.class).single();
        if (open) messages.add("Wait until the configured demonstration objection submission period has ended.");
        messages.addAll(db.sql("""
                SELECT 'Complete the hearing and record a reasoned decision for objection ' || g.reference || '.'
                FROM dhara.grievances g WHERE g.application_id=? AND g.grievance_type='ACQUISITION_OBJECTION'
                  AND (g.status NOT IN ('RESOLVED','REJECTED','CLOSED')
                    OR NOT EXISTS (SELECT 1 FROM dhara.grievance_resolutions r WHERE r.grievance_id=g.id
                                  AND r.review_cycle=g.review_cycle AND (r.outcome='WITHDRAWN_BY_COMPLAINANT' OR EXISTS (
                                      SELECT 1 FROM dhara.grievance_hearings h WHERE h.grievance_id=g.id
                                      AND h.review_cycle=g.review_cycle AND h.status='COMPLETED'))))
                ORDER BY g.id LIMIT 50
                """).param(applicationId).query(String.class).list());
        return messages;
    }
}
