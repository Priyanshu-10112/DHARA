package com.dhara.workflow.entity;

import jakarta.persistence.*;
import lombok.Getter;

@Entity
@Table(name = "compliance_gates")
@Getter
public class ComplianceGate {
    @Id
    private Long id;
    private String code;
    private String section;
    private String displayName;
    private String description;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage stage;
    private boolean scheduledAreaOnly;
    private boolean needsDeposit;
    private String checklist;
}
