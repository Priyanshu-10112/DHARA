package com.dhara.application.entity;

import com.dhara.user.entity.User;
import jakarta.persistence.*;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;

@Entity
@Immutable
@Table(name = "application_history")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ApplicationHistory {
    public enum Action {
        CREATED, UPDATED, SUBMITTED
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private User actor;
    @Enumerated(EnumType.STRING)
    private Action action;
    @Enumerated(EnumType.STRING)
    private ApplicationStatus previousStatus;
    @Enumerated(EnumType.STRING)
    private ApplicationStatus newStatus;
    private String remarks;
    private Instant createdAt;

    public ApplicationHistory(Application application, User actor, Action action,
                              ApplicationStatus previousStatus, Instant now) {
        this.application = application;
        this.actor = actor;
        this.action = action;
        this.previousStatus = previousStatus;
        this.newStatus = application.getStatus();
        this.createdAt = now;
    }
}
