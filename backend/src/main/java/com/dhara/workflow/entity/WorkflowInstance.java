package com.dhara.workflow.entity;

import com.dhara.application.entity.Application;
import com.dhara.workflow.entity.WorkflowTypes.Status;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;

@Entity
@Table(name = "workflow_instances")
@Getter
public class WorkflowInstance {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage currentStage;
    @Enumerated(EnumType.STRING)
    private Status status;
    private Instant startedAt;
    private Instant completedAt;
    private Instant updatedAt;
    @Version
    private long version;

    protected WorkflowInstance() {
    }

    public WorkflowInstance(Application application, WorkflowStage initialStage, Instant now) {
        this.application = application;
        this.currentStage = initialStage;
        this.status = Status.ACTIVE;
        this.startedAt = now;
        this.updatedAt = now;
    }

    public void moveTo(WorkflowStage stage, Instant now) {
        this.currentStage = stage;
        touch(now);
    }

    public void close(Status status, Instant now) {
        this.status = status;
        this.completedAt = now;
        touch(now);
    }

    public void touch(Instant now) {
        this.updatedAt = now;
    }
}
