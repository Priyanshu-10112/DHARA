package com.dhara.document.service;

import com.dhara.application.entity.Application;
import com.dhara.application.repository.ApplicationRepository;
import com.dhara.application.service.ApplicationService;
import com.dhara.common.exception.BusinessRuleException;
import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.document.dto.DocumentRequests;
import com.dhara.document.dto.DocumentResponse;
import com.dhara.document.dto.DocumentResponse.Decision;
import com.dhara.document.dto.DocumentResponse.Type;
import com.dhara.document.dto.DocumentResponse.Version;
import com.dhara.document.entity.*;
import com.dhara.document.repository.*;
import com.dhara.document.storage.FileStorageService;
import com.dhara.document.storage.FileStorageService.ValidatedFile;
import com.dhara.user.context.DemoUserContext;
import com.dhara.user.entity.User;
import com.dhara.user.repository.UserRepository;
import com.dhara.workflow.entity.WorkflowStage;
import com.dhara.workflow.repository.WorkflowInstanceRepository;
import com.dhara.workflow.repository.WorkflowStageRepository;
import java.io.IOException;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class DocumentService {
    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);
    private final DocumentRepository documents;
    private final DocumentVersionRepository versions;
    private final DocumentVerificationRepository history;
    private final DocumentTypeRepository types;
    private final WorkflowStageRepository stages;
    private final WorkflowInstanceRepository workflows;
    private final ApplicationRepository applicationRows;
    private final ApplicationService applications;
    private final DemoUserContext demoUser;
    private final UserRepository users;
    private final FileStorageService storage;

    public DocumentService(DocumentRepository documents, DocumentVersionRepository versions,
            DocumentVerificationRepository history, DocumentTypeRepository types, WorkflowStageRepository stages,
            WorkflowInstanceRepository workflows, ApplicationRepository applicationRows, ApplicationService applications,
            DemoUserContext demoUser, UserRepository users, FileStorageService storage) {
        this.documents = documents;
        this.versions = versions;
        this.history = history;
        this.types = types;
        this.stages = stages;
        this.workflows = workflows;
        this.applicationRows = applicationRows;
        this.applications = applications;
        this.demoUser = demoUser;
        this.users = users;
        this.storage = storage;
    }

    public List<Type> types() {
        return types.findByActiveTrueOrderById().stream().map(Type::from).toList();
    }

    public List<DocumentResponse> list(String identifier, String category, String stage, DocumentStatus status) {
        long applicationId = applications.resolveId(identifier);
        if (category != null) type(category);
        if (stage != null) stage(stage);
        var docs = documents.list(applicationId, category, stage, status);
        var decisions = history.findByDocumentVersionIdIn(docs.stream().map(doc -> doc.getCurrentVersion().getId()).toList())
                .stream().collect(Collectors.toMap(decision -> decision.getDocumentVersion().getId(), Function.identity()));
        return docs.stream().map(doc -> DocumentResponse.from(doc, decisions.get(doc.getCurrentVersion().getId()))).toList();
    }

    public DocumentResponse get(long id) {
        var document = find(id);
        var decisions = history.findByDocumentVersionIdIn(List.of(document.getCurrentVersion().getId()));
        return DocumentResponse.from(document, decisions.isEmpty() ? null : decisions.getFirst());
    }

    public List<Version> versions(long id) {
        find(id);
        return versions.findByDocumentIdOrderByVersionNumberDesc(id).stream().map(Version::from).toList();
    }

    public List<Decision> history(long id) {
        find(id);
        return history.findByDocumentIdOrderByCreatedAtDescIdDesc(id).stream().map(Decision::from).toList();
    }

    public StoredDocument file(long id, Long versionId) {
        var doc = find(id);
        var version = versionId == null ? doc.getCurrentVersion() : versions.findByDocumentIdAndId(id, versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Document version not found."));
        return new StoredDocument(storage.load(version.getStorageKey()), version.getOriginalFileName(),
                version.getContentType(), version.getFileSize());
    }

    @Transactional
    public DocumentResponse upload(String identifier, DocumentRequests.Upload request) {
        User actor = actor();
        var file = validate(request.file());
        var app = lockCase(applications.resolveId(identifier));
        var document = documents.save(new Document(app, type(request.documentTypeCode()), stage(request.workflowStageCode()),
                request.title().strip(), request.description(), null, actor, Instant.now()));
        return addVersion(document, actor, file, request.remarks(), 1);
    }

    @Transactional
    public DocumentResponse uploadVersion(long id, DocumentRequests.NewVersion request) {
        User actor = actor();
        var file = validate(request.file());
        var document = lockDocument(id);
        requireVersion(document, request.expectedVersionId());
        return addVersion(document, actor, file, request.remarks(), document.getCurrentVersion().getVersionNumber() + 1);
    }

    @Transactional
    public DocumentResponse decide(long id, DocumentRequests.Decision request, DocumentStatus status) {
        return decide(id,request,status,actor());
    }

    private DocumentResponse decide(long id, DocumentRequests.Decision request, DocumentStatus status, User actor) {
        var document = lockDocument(id);
        requireVersion(document, request.expectedVersionId());
        if (document.getStatus() != DocumentStatus.PENDING_VERIFICATION) {
            throw new BusinessRuleException("A verification decision already exists for this version. Upload a new version.");
        }
        if (status == DocumentStatus.REJECTED && (request.remarks() == null || request.remarks().isBlank())) {
            throw new InvalidRequestException("Enter rejection remarks.");
        }
        if (status == DocumentStatus.VERIFIED) storage.load(document.getCurrentVersion().getStorageKey());
        Instant now = Instant.now();
        var decision = history.save(new DocumentVerification(document, actor, status, request.remarks(), now));
        document.decide(status, now);
        documents.flush();
        return DocumentResponse.from(document, decision);
    }

    @Transactional
    public void provision(String reference, List<Sample> samples) {
        var app = lockCase(applications.resolveId(reference));
        for (Sample sample : samples) {
            var existing = documents.findByApplicationIdAndSeedCode(app.getId(), sample.type());
            if (existing.isPresent()) {
                var sampleVersion = versions.findByDocumentIdAndVersionNumber(existing.get().getId(), 1).orElseThrow();
                if (!storage.exists(sampleVersion.getStorageKey())) {
                    var file = bundled(sample.resource());
                    if (!sampleVersion.getSha256Checksum().equals(file.checksum())) {
                        throw new IllegalStateException("Bundled evidence differs from its persisted checksum.");
                    }
                    storage.store(sampleVersion.getStorageKey(), file);
                }
            } else {
                var file = bundled(sample.resource());
                var document = documents.save(new Document(app, type(sample.type()), stage(sample.stage()), sample.title(),
                        "Fictional demonstration sample for this acquisition case.", sample.type(),
                        app.getApplicant(), Instant.now()));
                addVersion(document, app.getApplicant(), file, "Bundled demonstration evidence.", 1);
            }
        }
    }

    @Transactional
    public void provisionPossessionTrainingEvidence(List<Sample> samples,long actorId) {
        String reference="DHARA-MP-DEMO-2026-900005";
        long app=applications.resolveId(reference);
        var actor=users.getReferenceById(actorId);
        var missing=samples.stream().filter(sample -> documents.findByApplicationIdAndSeedCode(app,sample.type()).isEmpty()).toList();
        provision(reference,missing);
        for (Sample sample:missing) {
            var record=documents.findByApplicationIdAndSeedCode(app,sample.type()).orElseThrow();
            decide(record.getId(),new DocumentRequests.Decision(record.getCurrentVersion().getId(),
                    "Verified fictional evidence for the dedicated field training case."),DocumentStatus.VERIFIED,actor);
        }
    }

    private DocumentResponse addVersion(Document document, User actor, ValidatedFile file, String remarks, int number) {
        String key = "%d/%d/v%d-%s.%s".formatted(document.getApplication().getId(), document.getId(), number,
                UUID.randomUUID(), file.extension());
        storage.store(key, file);
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_ROLLED_BACK) return;
                try {
                    storage.remove(key);
                } catch (RuntimeException exception) {
                    log.error("Rolled-back document file could not be removed.", exception);
                }
            }
        });
        Instant now = Instant.now();
        var version = versions.save(new DocumentVersion(document, number, file, key, actor, remarks, now));
        document.replaceWith(version, now);
        documents.flush();
        return DocumentResponse.from(document, null);
    }

    private Application lockCase(long id) {
        // The application lock covers drafts and initialization. The workflow lock serializes evidence
        // updates with gate checks and advancement for submitted applications.
        var application = applicationRows.findForSubmission(id)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found."));
        workflows.findForChange(id);
        return application;
    }

    private Document lockDocument(long id) {
        lockCase(documents.findApplicationId(id).orElseThrow(DocumentService::notFound));
        return documents.lockById(id).orElseThrow(DocumentService::notFound);
    }

    private Document find(long id) {
        return documents.findById(id).orElseThrow(DocumentService::notFound);
    }

    private void requireVersion(Document document, long expectedVersionId) {
        if (document.getCurrentVersion().getId() != expectedVersionId) {
            throw new BusinessRuleException("This document has a newer version. Refresh the case and retry.");
        }
    }

    private User actor() {
        return users.getReferenceById(demoUser.requireUser().id());
    }

    private DocumentType type(String code) {
        return types.findByCodeAndActiveTrue(code)
                .orElseThrow(() -> new InvalidRequestException("Choose an active document category."));
    }

    private WorkflowStage stage(String code) {
        return stages.findByCodeAndActiveTrue(code)
                .orElseThrow(() -> new InvalidRequestException("Choose an active workflow stage."));
    }

    private ValidatedFile validate(MultipartFile file) {
        try {
            return storage.validate(file.getOriginalFilename(), file.getInputStream());
        } catch (IOException exception) {
            throw new IllegalStateException("The uploaded document could not be read.", exception);
        }
    }

    private ValidatedFile bundled(Resource resource) {
        try {
            return storage.validate(resource.getFilename(), resource.getInputStream());
        } catch (IOException exception) {
            throw new IllegalStateException("Bundled evidence could not be read.", exception);
        }
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Document not found.");
    }

    public record StoredDocument(Resource content, String filename, String contentType, long size) {
    }

    public record Sample(String stage, String type, String title, Resource resource) {
    }
}
