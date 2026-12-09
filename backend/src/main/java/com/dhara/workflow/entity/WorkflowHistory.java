package com.dhara.workflow.entity;

import com.dhara.application.entity.Application;
import com.dhara.user.entity.User;
import com.dhara.workflow.entity.WorkflowTypes.Action;
import com.dhara.workflow.entity.WorkflowTypes.Status;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import lombok.Getter;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(name = "workflow_history")
@Getter
public class WorkflowHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowInstance workflowInstance;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User actor;
    @Enumerated(EnumType.STRING)
    private Action action;
    @ManyToOne(fetch = FetchType.LAZY)
    private WorkflowStage previousStage;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage newStage;
    @Enumerated(EnumType.STRING)
    private Status previousStatus;
    @Enumerated(EnumType.STRING)
    private Status newStatus;
    private String remarks;
    private String gateCode;
    private String depositReference;
    private BigDecimal depositAmount;
    private Instant createdAt;

    protected WorkflowHistory() {
    }

    public WorkflowHistory(WorkflowInstance instance, User actor, Action action, WorkflowStage previousStage,
                           Status previousStatus, String remarks, String gateCode, String depositReference,
                           BigDecimal depositAmount, Instant now) {
        this.application = instance.getApplication();
        this.workflowInstance = instance;
        this.actor = actor;
        this.action = action;
        this.previousStage = previousStage;
        this.newStage = instance.getCurrentStage();
        this.previousStatus = previousStatus;
        this.newStatus = instance.getStatus();
        this.remarks = remarks;
        this.gateCode = gateCode;
        this.depositReference = depositReference;
        this.depositAmount = depositAmount;
        this.createdAt = now;
    }
}
