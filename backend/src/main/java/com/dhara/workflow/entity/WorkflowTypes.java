package com.dhara.workflow.entity;

public final class WorkflowTypes {
    private WorkflowTypes() {
    }

    public enum Status { ACTIVE, COMPLETED, REJECTED }
    public enum StageStatus { PENDING, ACTIVE, COMPLETED, REJECTED }
    public enum GateStatus { PENDING, CLEARED, NOT_APPLICABLE }
    public enum DepositStatus { PENDING, PARTIAL, CLEARED }
    public enum Action { WORKFLOW_INITIALIZED, STAGE_ADVANCED, WORKFLOW_REJECTED, GATE_CLEARED, DEPOSIT_RECORDED, WORKFLOW_COMPLETED }
}
