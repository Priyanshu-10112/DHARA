package com.dhara.application.entity;

import com.dhara.user.entity.Jurisdiction;
import com.dhara.user.entity.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "applications")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Application {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(length = 64, unique = true)
    private String caseNumber;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User applicant;
    @ManyToOne(fetch = FetchType.LAZY)
    private Jurisdiction jurisdiction;
    @Embedded
    private ApplicationDetails details;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private ApplicationStatus status;
    private Instant createdAt;
    private Instant updatedAt;
    private Instant submittedAt;
    @Version
    private long version;

    public Application(User applicant, Jurisdiction jurisdiction, ApplicationDetails details, Instant now) {
        this.applicant = applicant;
        this.createdAt = now;
        this.status = ApplicationStatus.DRAFT;
        revise(jurisdiction, details, now);
    }

    public void revise(Jurisdiction jurisdiction, ApplicationDetails details, Instant now) {
        this.jurisdiction = jurisdiction;
        this.details = details;
        this.updatedAt = now;
    }

    public void submit(String caseNumber, Instant now) {
        this.caseNumber = caseNumber;
        this.status = ApplicationStatus.SUBMITTED;
        this.submittedAt = now;
        this.updatedAt = now;
    }
}
