package com.dhara.workflow.service;

import com.dhara.common.exception.BusinessRuleException;
import com.dhara.workflow.entity.*;
import com.dhara.workflow.entity.WorkflowTypes.*;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
public class TransitionValidator {
    public void requireActive(WorkflowInstance instance, long version) {
        if (instance.getStatus() != Status.ACTIVE) {
            throw new BusinessRuleException("Only an active workflow can be changed.");
        }
        if (instance.getVersion() != version) {
            throw new BusinessRuleException("This workflow has changed. Refresh the case and try again.");
        }
    }

    public List<String> pending(WorkflowInstance instance, List<ApplicationComplianceGate> gates,
                                ApplicationDeposit deposit) {
        if (instance.getStatus() != Status.ACTIVE) return List.of();
        var pending = new ArrayList<String>();
        for (var record : gates) {
            var gate = record.getGate();
            if (!gate.getStage().getId().equals(instance.getCurrentStage().getId())) continue;
            if (record.getStatus() != GateStatus.NOT_APPLICABLE
                    && gate.isNeedsDeposit() && deposit.getStatus() != DepositStatus.CLEARED) {
                pending.add("Complete the simulated acquisition-cost deposit.");
            }
            if (record.getStatus() == GateStatus.PENDING) {
                pending.add("Clear " + gate.getSection() + " " + gate.getDisplayName() + ".");
            }
        }
        return pending;
    }

}
