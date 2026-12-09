package com.dhara.workflow.dto;

import com.dhara.user.entity.User;
import com.dhara.workflow.entity.*;
import com.dhara.workflow.entity.WorkflowTypes.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record WorkflowResponse(long applicationId, long version, Status status, Stage currentStage,
                               Instant startedAt, Instant completedAt, List<StageRecord> stages, List<Gate> gates,
                               Deposit deposit, List<String> pendingPrerequisites, List<String> availableActions) {
    public record Actor(long id, String name) {
        public static Actor from(User user) {
            return user == null ? null : new Actor(user.getId(), user.getFullName());
        }
    }

    public record Stage(String code, String displayName, String description, int sequenceOrder,
                        String responsibleLabel, String responsibleRoleCode) {
        public static Stage from(WorkflowStage stage) {
            return new Stage(stage.getCode(), stage.getDisplayName(), stage.getDescription(),
                    stage.getSequenceOrder(), stage.getResponsibleLabel(), stage.getResponsibleRoleCode());
        }
    }

    public record StageRecord(Stage stage, StageStatus status, Actor assignedUser, Actor completedBy,
                              Instant startedAt, Instant completedAt, String remarks) {
        public static StageRecord from(WorkflowStageRecord record) {
            var assigned = record.getAssignedUser();
            return new StageRecord(Stage.from(record.getStage()), record.getStatus(),
                    Actor.from(assigned != null && assigned.isActive() ? assigned : null),
                    Actor.from(record.getCompletedBy()), record.getStartedAt(), record.getCompletedAt(), record.getRemarks());
        }
    }

    public record Gate(String code, String section, String displayName, String description, String stageCode,
                       GateStatus status, boolean needsDeposit, boolean eligible, boolean simulatedVerification,
                       List<String> checklist, Actor clearedBy, Instant clearedAt, String remarks) {
        public static Gate from(ApplicationComplianceGate record, boolean eligible) {
            var gate = record.getGate();
            return new Gate(gate.getCode(), gate.getSection(), gate.getDisplayName(), gate.getDescription(),
                    gate.getStage().getCode(), record.getStatus(), gate.isNeedsDeposit(), eligible, true,
                    gate.getChecklist().lines().toList(), Actor.from(record.getClearedBy()),
                    record.getClearedAt(), record.getRemarks());
        }
    }

    public record Deposit(String type, BigDecimal requiredAmount, BigDecimal depositedAmount,
                          BigDecimal outstandingAmount, String currency, DepositStatus status,
                          boolean simulated, String referenceNumber, Actor recordedBy, Instant depositedAt) {
        public static Deposit from(ApplicationDeposit record) {
            return new Deposit(record.getDepositType(), record.getRequiredAmount(), record.getDepositedAmount(),
                    record.outstanding(), "INR", record.getStatus(), true, record.getReferenceNumber(),
                    Actor.from(record.getRecordedBy()), record.getDepositedAt());
        }
    }

    public record History(long id, Actor actor, Action action, String previousStage, String newStage,
                          Status previousStatus, Status newStatus, String remarks, String gateCode,
                          String depositReference, BigDecimal depositAmount, Instant createdAt) {
        public static History from(WorkflowHistory record) {
            return new History(record.getId(), Actor.from(record.getActor()), record.getAction(),
                    record.getPreviousStage() == null ? null : record.getPreviousStage().getCode(),
                    record.getNewStage().getCode(), record.getPreviousStatus(), record.getNewStatus(),
                    record.getRemarks(), record.getGateCode(), record.getDepositReference(),
                    record.getDepositAmount(), record.getCreatedAt());
        }
    }
}
