package com.dhara.workflow.entity;

import com.dhara.user.entity.User;
import jakarta.persistence.*;
import lombok.Getter;

@Entity
@Table(name = "workflow_stages")
@Getter
public class WorkflowStage {
    @Id
    private Long id;
    private String code;
    private String displayName;
    private String description;
    private int sequenceOrder;
    private String responsibleLabel;
    private String responsibleRoleCode;
    @ManyToOne(fetch = FetchType.LAZY)
    private User defaultAssignee;
    private boolean active;
}
