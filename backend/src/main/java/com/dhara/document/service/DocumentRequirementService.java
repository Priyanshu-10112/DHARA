package com.dhara.document.service;

import com.dhara.document.dto.DocumentRequirementResponse;
import com.dhara.document.dto.DocumentRequirementResponse.State;
import com.dhara.document.entity.Document;
import com.dhara.document.entity.DocumentStatus;
import com.dhara.document.repository.DocumentRepository;
import com.dhara.document.repository.StageDocumentRequirementRepository;
import com.dhara.document.storage.FileStorageService;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DocumentRequirementService {
    private final StageDocumentRequirementRepository requirements;
    private final DocumentRepository documents;
    private final FileStorageService storage;

    public DocumentRequirementService(StageDocumentRequirementRepository requirements, DocumentRepository documents,
                                      FileStorageService storage) {
        this.requirements = requirements;
        this.documents = documents;
        this.storage = storage;
    }

    public List<DocumentRequirementResponse> forStage(long applicationId, String stageCode) {
        var definitions = requirements.findByWorkflowStageCodeAndActiveTrueOrderById(stageCode);
        if (definitions.isEmpty()) return List.of();
        var byStageAndType = documents.list(applicationId, null, null, null).stream()
                .collect(Collectors.groupingBy(doc -> new Evidence(doc.getWorkflowStage().getCode(),
                        doc.getDocumentType().getCode())));
        return definitions.stream().map(rule -> {
            String source = rule.getEvidenceStage().getCode();
            var type = rule.getDocumentType();
            var candidates = byStageAndType.getOrDefault(new Evidence(source, type.getCode()), List.of());
            var state = evaluate(candidates, rule.isVerificationRequired());
            return new DocumentRequirementResponse(stageCode, source, type.getCode(), type.getDisplayName(),
                    rule.isMandatory(), rule.isVerificationRequired(), state);
        }).toList();
    }

    public List<String> pending(long applicationId, String stageCode) {
        return forStage(applicationId, stageCode).stream()
                .filter(rule -> rule.mandatory() && rule.state() != State.SATISFIED)
                .map(rule -> switch (rule.state()) {
                    case MISSING -> "Upload required evidence: " + rule.displayName() + ".";
                    case FILE_MISSING -> "Restore or replace the missing file: " + rule.displayName() + ".";
                    case REJECTED -> "Replace rejected evidence: " + rule.displayName() + ".";
                    default -> "Verify the current version: " + rule.displayName() + ".";
                }).toList();
    }

    private State evaluate(List<Document> candidates, boolean verificationRequired) {
        if (candidates.isEmpty()) return State.MISSING;
        var available = candidates.stream().filter(doc -> doc.getCurrentVersion() != null
                && storage.exists(doc.getCurrentVersion().getStorageKey())).toList();
        if (available.isEmpty()) return State.FILE_MISSING;
        if (available.stream().anyMatch(doc -> doc.getStatus() == DocumentStatus.VERIFIED
                || (!verificationRequired && doc.getStatus() == DocumentStatus.PENDING_VERIFICATION))) {
            return State.SATISFIED;
        }
        return available.stream().anyMatch(doc -> doc.getStatus() == DocumentStatus.PENDING_VERIFICATION)
                ? State.PENDING_VERIFICATION : State.REJECTED;
    }

    private record Evidence(String stage, String type) {
    }
}
