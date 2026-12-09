package com.dhara.workflow.entity;

import com.dhara.application.entity.Application;
import com.dhara.user.entity.User;
import com.dhara.workflow.entity.WorkflowTypes.DepositStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import lombok.Getter;

@Entity
@Table(name = "application_deposits")
@Getter
public class ApplicationDeposit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;
    private String depositType;
    // Runtime submissions have no preset deposit requirement, matching the generic demo flow.
    @Column(insertable = false, updatable = false)
    @org.hibernate.annotations.Generated
    private BigDecimal requiredAmount;
    private BigDecimal depositedAmount;
    private String referenceNumber;
    @Enumerated(EnumType.STRING)
    private DepositStatus status;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recorded_by")
    private User recordedBy;
    private Instant depositedAt;
    @Version
    private long version;

    protected ApplicationDeposit() {
    }

    public ApplicationDeposit(Application application) {
        this.application = application;
        this.depositType = "ACQUISITION_COST";
        this.depositedAmount = BigDecimal.ZERO;
        this.status = DepositStatus.CLEARED;
    }

    public BigDecimal outstanding() {
        return requiredAmount.subtract(depositedAmount);
    }

    public void record(BigDecimal amount, String reference, User actor, Instant now) {
        this.depositedAmount = depositedAmount.add(amount);
        this.referenceNumber = reference;
        this.recordedBy = actor;
        this.depositedAt = now;
        this.status = outstanding().signum() == 0 ? DepositStatus.CLEARED : DepositStatus.PARTIAL;
    }
}
