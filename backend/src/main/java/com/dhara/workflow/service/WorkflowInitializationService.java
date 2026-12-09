package com.dhara.workflow.service;

import com.dhara.application.entity.ApplicationStatus;
import com.dhara.application.repository.ApplicationRepository;
import com.dhara.common.exception.BusinessRuleException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.user.entity.User;
import com.dhara.user.repository.UserRepository;
import com.dhara.workflow.entity.*;
import com.dhara.workflow.entity.WorkflowTypes.Action;
import com.dhara.workflow.repository.*;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkflowInitializationService {
    private final ApplicationRepository applications;
    private final WorkflowInstanceRepository workflows;
    private final WorkflowStageRepository stages;
    private final WorkflowStageRecordRepository records;
    private final ComplianceGateRepository gates;
    private final ApplicationComplianceGateRepository caseGates;
    private final ApplicationDepositRepository deposits;
    private final WorkflowHistoryRepository history;
    private final UserRepository users;

    public WorkflowInitializationService(ApplicationRepository applications, WorkflowInstanceRepository workflows,
            WorkflowStageRepository stages, WorkflowStageRecordRepository records, ComplianceGateRepository gates,
            ApplicationComplianceGateRepository caseGates, ApplicationDepositRepository deposits,
            WorkflowHistoryRepository history, UserRepository users) {
        this.applications = applications;
        this.workflows = workflows;
        this.stages = stages;
        this.records = records;
        this.gates = gates;
        this.caseGates = caseGates;
        this.deposits = deposits;
        this.history = history;
        this.users = users;
    }

    @Transactional
    public void initialize(long applicationId, User actor, Instant now) {
        var application = applications.findForSubmission(applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found."));
        if (application.getStatus() != ApplicationStatus.SUBMITTED) {
            throw new BusinessRuleException("Only submitted applications have a workflow.");
        }
        if (workflows.existsByApplicationId(applicationId)) return;

        var definitions = stages.findByActiveTrueOrderBySequenceOrder();
        var initial = definitions.getFirst();
        var workflow = workflows.save(new WorkflowInstance(application, initial, now));
        Map<String, User> assignments = new HashMap<>();
        for (User user : users.findByActiveTrueOrderById()) {
            assignments.putIfAbsent(user.getRole().getCode(), user);
        }
        records.saveAll(definitions.stream().map(stage -> {
            var preferred = stage.getDefaultAssignee();
            var assignee = preferred != null && preferred.isActive() ? preferred : assignments.get(stage.getResponsibleRoleCode());
            var record = new WorkflowStageRecord(workflow, stage, assignee);
            if (stage.getId().equals(initial.getId())) record.start(now);
            return record;
        }).toList());
        boolean scheduled = application.getDetails() != null && Boolean.TRUE.equals(application.getDetails().scheduledArea());
        caseGates.saveAll(gates.findAllByOrderById().stream()
                .map(gate -> new ApplicationComplianceGate(application, gate, scheduled)).toList());
        deposits.save(new ApplicationDeposit(application));
        history.save(new WorkflowHistory(workflow, actor, Action.WORKFLOW_INITIALIZED, null, null,
                "Workflow initialized on submission.", null, null, null, now));
    }
}
