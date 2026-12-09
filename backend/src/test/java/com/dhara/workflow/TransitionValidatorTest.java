package com.dhara.workflow;

import com.dhara.common.exception.BusinessRuleException;
import com.dhara.workflow.entity.WorkflowInstance;
import com.dhara.workflow.entity.WorkflowStage;
import com.dhara.workflow.entity.WorkflowTypes.Status;
import com.dhara.workflow.service.TransitionValidator;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TransitionValidatorTest {
    @Test
    void rejectsStaleAndTerminalWorkflows() {
        var instance = new WorkflowInstance(null, new WorkflowStage(), Instant.EPOCH);
        var validator = new TransitionValidator();
        validator.requireActive(instance, 0);
        assertThatThrownBy(() -> validator.requireActive(instance, 1)).isInstanceOf(BusinessRuleException.class);
        instance.close(Status.COMPLETED, Instant.EPOCH);
        assertThatThrownBy(() -> validator.requireActive(instance, 0)).isInstanceOf(BusinessRuleException.class);
    }
}
