package com.dhara.workflow.entity;

import com.dhara.user.entity.User;
import com.dhara.workflow.entity.WorkflowTypes.StageStatus;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;

@Entity
@Table(name = "workflow_stage_records")
@Getter
public class WorkflowStageRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowInstance workflowInstance;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage stage;
    @Enumerated(EnumType.STRING)
    private StageStatus status;
    @ManyToOne(fetch = FetchType.LAZY)
    private User assignedUser;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "completed_by")
    private User completedBy;
    private String remarks;
    private Instant startedAt;
    private Instant completedAt;

    protected WorkflowStageRecord() {
    }

    public WorkflowStageRecord(WorkflowInstance instance, WorkflowStage stage, User assignedUser) {
        this.workflowInstance = instance;
        this.stage = stage;
        this.assignedUser = assignedUser;
        this.status = StageStatus.PENDING;
    }

    public void start(Instant now) {
        this.status = StageStatus.ACTIVE;
        this.startedAt = now;
    }

    public void finish(StageStatus status, User actor, String remarks, Instant now) {
        this.status = status;
        this.completedBy = actor;
        this.remarks = remarks;
        this.completedAt = now;
    }
}
