package com.dhara.workflow.service;

import com.dhara.application.service.ApplicationService;
import com.dhara.common.exception.BusinessRuleException;
import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.user.context.DemoUserContext;
import com.dhara.document.service.DocumentRequirementService;
import com.dhara.gis.validator.GisPrerequisiteValidator;
import com.dhara.notice.service.NoticePrerequisites;
import com.dhara.grievance.service.GrievancePrerequisites;
import com.dhara.compensation.service.FinancialPrerequisites;
import com.dhara.field.service.FieldPrerequisites;
import com.dhara.user.entity.User;
import com.dhara.user.repository.UserRepository;
import com.dhara.workflow.dto.WorkflowRequests.*;
import com.dhara.workflow.dto.WorkflowResponse;
import com.dhara.workflow.dto.WorkflowResponse.*;
import com.dhara.workflow.entity.*;
import com.dhara.workflow.entity.WorkflowTypes.*;
import com.dhara.workflow.repository.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class WorkflowService {
    private final ApplicationService applications;
    private final WorkflowInstanceRepository workflows;
    private final WorkflowStageRepository stages;
    private final WorkflowStageRecordRepository records;
    private final ApplicationComplianceGateRepository gates;
    private final ApplicationDepositRepository deposits;
    private final WorkflowHistoryRepository history;
    private final DemoUserContext demoUser;
    private final UserRepository users;
    private final TransitionValidator validator;
    private final ComplianceGateService compliance;
    private final DocumentRequirementService documentRequirements;
    private final GisPrerequisiteValidator gisRequirements;
    private final NoticePrerequisites noticeRequirements;
    private final GrievancePrerequisites grievanceRequirements;
    private final FinancialPrerequisites financialRequirements;
    private final FieldPrerequisites fieldRequirements;

    public WorkflowService(ApplicationService applications, WorkflowInstanceRepository workflows,
            WorkflowStageRepository stages, WorkflowStageRecordRepository records,
            ApplicationComplianceGateRepository gates, ApplicationDepositRepository deposits,
            WorkflowHistoryRepository history, DemoUserContext demoUser, UserRepository users,
            TransitionValidator validator, ComplianceGateService compliance, DocumentRequirementService documentRequirements, GisPrerequisiteValidator gisRequirements,
            NoticePrerequisites noticeRequirements, GrievancePrerequisites grievanceRequirements, FinancialPrerequisites financialRequirements, FieldPrerequisites fieldRequirements) {
        this.applications = applications;
        this.workflows = workflows;
        this.stages = stages;
        this.records = records;
        this.gates = gates;
        this.deposits = deposits;
        this.history = history;
        this.demoUser = demoUser;
        this.users = users;
        this.validator = validator;
        this.compliance = compliance;
        this.documentRequirements = documentRequirements;
        this.gisRequirements = gisRequirements;
        this.noticeRequirements = noticeRequirements;
        this.grievanceRequirements = grievanceRequirements;
        this.financialRequirements = financialRequirements;
        this.fieldRequirements = fieldRequirements;
    }

    public WorkflowResponse get(String id) {
        return response(load(id, false));
    }

    public List<Stage> definitions() {
        return stages.findByActiveTrueOrderBySequenceOrder().stream().map(Stage::from).toList();
    }

    public List<History> history(String id) {
        long applicationId = applications.resolveId(id);
        workflows.findByApplicationId(applicationId).orElseThrow(this::missingWorkflow);
        return history.findByApplicationIdOrderByCreatedAtAscIdAsc(applicationId).stream().map(History::from).toList();
    }

    @Transactional
    public WorkflowResponse advance(String id, Advance request) {
        User actor = actor();
        CaseWorkflow data = load(id, true);
        WorkflowInstance instance = data.instance();
        validator.requireActive(instance, request.version());
        var pending = pending(data);
        if (!pending.isEmpty()) throw new BusinessRuleException(String.join(" ", pending));
        var current = data.current();
        var stage = current.getStage();
        Instant now = Instant.now();
        current.finish(StageStatus.COMPLETED, actor, request.remarks(), now);
        int nextIndex = data.stages().indexOf(current) + 1;
        if (nextIndex == data.stages().size()) {
            instance.close(Status.COMPLETED, now);
            append(instance, actor, Action.WORKFLOW_COMPLETED, stage, request.remarks(), null, null, null, now);
        } else {
            // Release the partial unique index entry before starting its successor.
            records.flush();
            var next = data.stages().get(nextIndex);
            next.start(now);
            instance.moveTo(next.getStage(), now);
            append(instance, actor, Action.STAGE_ADVANCED, stage, request.remarks(), null, null, null, now);
        }
        return response(data);
    }

    @Transactional
    public WorkflowResponse reject(String id, Reject request) {
        User actor = actor();
        CaseWorkflow data = load(id, true);
        WorkflowInstance instance = data.instance();
        validator.requireActive(instance, request.version());
        Instant now = Instant.now();
        var current = data.current();
        current.finish(StageStatus.REJECTED, actor, request.remarks(), now);
        instance.close(Status.REJECTED, now);
        append(instance, actor, Action.WORKFLOW_REJECTED, current.getStage(), request.remarks(), null, null, null, now);
        return response(data);
    }

    @Transactional
    public WorkflowResponse clearGate(String id, String gateCode, ClearGate request) {
        User actor = actor();
        CaseWorkflow data = load(id, true);
        WorkflowInstance instance = data.instance();
        validator.requireActive(instance, request.version());
        var gate = data.gates().stream().filter(entry -> entry.getGate().getCode().equals(gateCode)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Compliance gate not found."));
        Instant now = Instant.now();
        compliance.validateClearance(instance, gate, data.deposit(), request.demoVerified());
        var evidence = pendingDocuments(instance);
        if (!evidence.isEmpty()) throw new BusinessRuleException(String.join(" ", evidence));
        if ("s19_2".equals(gateCode)) {
            var publications = pendingNotices(instance);
            if (!publications.isEmpty()) throw new BusinessRuleException(String.join(" ", publications));
        }
        if ("s38".equals(gateCode)) {
            var financial = pendingFinancial(instance);
            if (!financial.isEmpty()) throw new BusinessRuleException(String.join(" ", financial));
        }
        gate.clear(actor, request.remarks(), now);
        instance.touch(now);
        append(instance, actor, Action.GATE_CLEARED, instance.getCurrentStage(), request.remarks(), gateCode,
                null, null, now);
        return response(data);
    }

    @Transactional
    public WorkflowResponse recordDeposit(String id, RecordDeposit request) {
        User actor = actor();
        CaseWorkflow data = load(id, true);
        WorkflowInstance instance = data.instance();
        String reference = request.referenceNumber().toUpperCase(Locale.ROOT);
        if (history.existsByDepositReference(reference)) throw duplicateDeposit();
        validator.requireActive(instance, request.version());
        var deposit = data.deposit();
        if (request.amount().signum() <= 0 || request.amount().compareTo(deposit.outstanding()) > 0) {
            throw new InvalidRequestException("Enter a positive simulated deposit up to the outstanding amount.");
        }
        Instant now = Instant.now();
        deposit.record(request.amount(), reference, actor, now);
        instance.touch(now);
        try {
            append(instance, actor, Action.DEPOSIT_RECORDED, instance.getCurrentStage(),
                    "Simulated acquisition-cost deposit.", null, reference, request.amount(), now);
        } catch (DataIntegrityViolationException exception) {
            // Different cases can race on the same globally unique reference.
            if (exception.getCause() instanceof ConstraintViolationException constraint
                    && "workflow_history_deposit_reference_key".equals(constraint.getConstraintName())) {
                throw duplicateDeposit();
            }
            throw exception;
        }
        return response(data);
    }

    private void append(WorkflowInstance instance, User actor, Action action, WorkflowStage previous, String remarks,
                        String gateCode, String reference, BigDecimal amount, Instant now) {
        history.saveAndFlush(new WorkflowHistory(instance, actor, action, previous, Status.ACTIVE,
                remarks, gateCode, reference, amount, now));
    }

    private CaseWorkflow load(String id, boolean write) {
        long applicationId = applications.resolveId(id);
        var instance = (write ? workflows.findForChange(applicationId) : workflows.findByApplicationId(applicationId))
                .orElseThrow(this::missingWorkflow);
        return new CaseWorkflow(instance, records.findByWorkflowInstanceIdOrderByStageSequenceOrder(instance.getId()),
                gates.findByApplicationIdOrderByGateStageSequenceOrder(applicationId),
                deposits.findByApplicationId(applicationId)
                        .orElseThrow(() -> new ResourceNotFoundException("Simulated deposit record not found.")));
    }

    private List<String> pendingDocuments(WorkflowInstance instance) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        return documentRequirements.pending(instance.getApplication().getId(), instance.getCurrentStage().getCode());
    }

    private List<String> pendingGis(WorkflowInstance instance) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        return gisRequirements.pending(instance.getApplication().getId(), instance.getCurrentStage().getCode());
    }

    private List<String> pendingNotices(WorkflowInstance instance) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        return noticeRequirements.pending(instance.getApplication().getId(), instance.getCurrentStage().getCode());
    }

    private List<String> pendingGrievances(WorkflowInstance instance) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        return grievanceRequirements.pending(instance.getApplication().getId(), instance.getCurrentStage().getCode());
    }

    private List<String> pendingFinancial(WorkflowInstance instance) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        return financialRequirements.pending(instance.getApplication().getId(), instance.getCurrentStage().getCode());
    }

    private List<String> pendingField(WorkflowInstance instance) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        return fieldRequirements.pending(instance.getApplication().getId(), instance.getCurrentStage().getCode());
    }

    private List<String> pending(CaseWorkflow data) {
        var pending = new ArrayList<>(validator.pending(data.instance(), data.gates(), data.deposit()));
        pending.addAll(pendingDocuments(data.instance()));
        pending.addAll(pendingGis(data.instance()));
        pending.addAll(pendingNotices(data.instance()));
        pending.addAll(pendingGrievances(data.instance()));
        pending.addAll(pendingFinancial(data.instance()));
        pending.addAll(pendingField(data.instance()));
        return pending;
    }

    private WorkflowResponse response(CaseWorkflow data) {
        var instance = data.instance();
        var evidence = pendingDocuments(instance);
        var pending = new ArrayList<>(validator.pending(instance, data.gates(), data.deposit()));
        pending.addAll(evidence);
        pending.addAll(pendingGis(instance));
        var publicationEvidence = pendingNotices(instance);
        pending.addAll(publicationEvidence);
        pending.addAll(pendingGrievances(instance));
        var financialEvidence = pendingFinancial(instance);
        pending.addAll(financialEvidence);
        pending.addAll(pendingField(instance));
        var caseGates = data.gates().stream()
                .map(gate -> Gate.from(gate, evidence.isEmpty() && compliance.eligible(instance, gate, data.deposit())
                        && (!"s19_2".equals(gate.getGate().getCode()) || publicationEvidence.isEmpty())
                        && (!"s38".equals(gate.getGate().getCode()) || financialEvidence.isEmpty()))).toList();
        var actions = new ArrayList<String>();
        if (instance.getStatus() == Status.ACTIVE) {
            if (pending.isEmpty()) actions.add("ADVANCE");
            actions.add("REJECT");
            if (data.deposit().outstanding().signum() > 0) actions.add("RECORD_DEPOSIT");
            if (caseGates.stream().anyMatch(Gate::eligible)) actions.add("CLEAR_GATE");
        }
        return new WorkflowResponse(instance.getApplication().getId(), instance.getVersion(), instance.getStatus(),
                Stage.from(instance.getCurrentStage()), instance.getStartedAt(), instance.getCompletedAt(),
                data.stages().stream().map(StageRecord::from).toList(), caseGates, Deposit.from(data.deposit()),
                pending, List.copyOf(actions));
    }

    private User actor() {
        return users.getReferenceById(demoUser.requireUser().id());
    }

    private ResourceNotFoundException missingWorkflow() {
        return new ResourceNotFoundException("No workflow exists for this application. Submit it first.");
    }

    private BusinessRuleException duplicateDeposit() {
        return new BusinessRuleException("This simulated deposit reference has already been recorded.");
    }

    private record CaseWorkflow(WorkflowInstance instance, List<WorkflowStageRecord> stages,
                                List<ApplicationComplianceGate> gates, ApplicationDeposit deposit) {
        WorkflowStageRecord current() {
            return stages.stream().filter(stage -> stage.getStage().getId().equals(instance.getCurrentStage().getId()))
                    .findFirst().orElseThrow();
        }
    }
}
