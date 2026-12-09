package com.dhara.workflow.entity;

import com.dhara.application.entity.Application;
import com.dhara.user.entity.User;
import com.dhara.workflow.entity.WorkflowTypes.GateStatus;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;

@Entity
@Table(name = "application_compliance_gates")
@Getter
public class ApplicationComplianceGate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private ComplianceGate gate;
    @Enumerated(EnumType.STRING)
    private GateStatus status;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cleared_by")
    private User clearedBy;
    private Instant clearedAt;
    private String remarks;
    @Version
    private long version;

    protected ApplicationComplianceGate() {
    }

    public ApplicationComplianceGate(Application application, ComplianceGate gate, boolean scheduledArea) {
        this.application = application;
        this.gate = gate;
        this.status = gate.isScheduledAreaOnly() && !scheduledArea ? GateStatus.NOT_APPLICABLE : GateStatus.PENDING;
    }

    public void clear(User actor, String remarks, Instant now) {
        this.status = GateStatus.CLEARED;
        this.clearedBy = actor;
        this.remarks = remarks;
        this.clearedAt = now;
    }
}
