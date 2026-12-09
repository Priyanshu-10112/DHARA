package com.dhara.notice.service;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class NoticePrerequisites {
    private final JdbcClient db;
    private final NoticeDeadlineService dates;

    public NoticePrerequisites(JdbcClient db,NoticeDeadlineService dates) {
        this.db=db;
        this.dates=dates;
    }

    public List<String> pending(long application,String stage) {
        return db.sql("""
                SELECT 'Complete the eligible simulated publication of ' || t.name || '.'
                FROM dhara.notice_types t JOIN dhara.workflow_stages s ON s.id=t.stage_id
                WHERE s.code=:stage AND cardinality(t.required_channels)>0
                AND NOT EXISTS (
                    SELECT 1 FROM dhara.notices n WHERE n.application_id=:app AND n.type_code=t.code AND n.status='PUBLISHED'
                    AND NOT EXISTS (
                        SELECT 1 FROM unnest(t.required_channels) required(channel) WHERE NOT EXISTS (
                            SELECT 1 FROM dhara.notice_publications p WHERE p.notice_id=n.id AND p.version=n.current_version
                            AND p.channel=required.channel AND p.effective_date + t.waiting_days <= :today
                        )
                    )
                ) ORDER BY t.name
                """).param("stage",stage).param("app",application).param("today",dates.today()).query(String.class).list();
    }
}
