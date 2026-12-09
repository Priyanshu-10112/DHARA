package com.dhara.document.entity;

import com.dhara.workflow.entity.WorkflowStage;
import jakarta.persistence.*;
import lombok.Getter;

@Entity
@Table(name = "stage_document_requirements")
@Getter
public class StageDocumentRequirement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage workflowStage;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private WorkflowStage evidenceStage;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private DocumentType documentType;
    private boolean mandatory;
    private boolean verificationRequired;
    private boolean active;
}
