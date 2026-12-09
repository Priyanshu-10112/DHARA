package com.dhara.workflow.service;

import com.dhara.common.exception.BusinessRuleException;
import com.dhara.common.exception.InvalidRequestException;
import com.dhara.workflow.entity.*;
import com.dhara.workflow.entity.WorkflowTypes.*;
import org.springframework.stereotype.Service;

@Service
public class ComplianceGateService {
    public boolean eligible(WorkflowInstance instance, ApplicationComplianceGate record, ApplicationDeposit deposit) {
        return instance.getStatus() == Status.ACTIVE
                && record.getStatus() == GateStatus.PENDING
                && atRequiredStage(instance, record)
                && (!record.getGate().isNeedsDeposit() || deposit.getStatus() == DepositStatus.CLEARED);
    }

    public void validateClearance(WorkflowInstance instance, ApplicationComplianceGate record,
                                  ApplicationDeposit deposit, boolean demoVerified) {
        if (!demoVerified) throw new InvalidRequestException("Confirm the simulated verification checklist.");
        if (record.getStatus() != GateStatus.PENDING) {
            throw new BusinessRuleException("Only a pending applicable gate can be cleared.");
        }
        if (!atRequiredStage(instance, record)) {
            throw new BusinessRuleException("The gate can only be cleared at its required stage.");
        }
        if (record.getGate().isNeedsDeposit() && deposit.getStatus() != DepositStatus.CLEARED) {
            throw new BusinessRuleException("The simulated acquisition-cost deposit must be complete before clearing this gate.");
        }
    }

    private boolean atRequiredStage(WorkflowInstance instance, ApplicationComplianceGate record) {
        return instance.getCurrentStage().getId().equals(record.getGate().getStage().getId());
    }
}
