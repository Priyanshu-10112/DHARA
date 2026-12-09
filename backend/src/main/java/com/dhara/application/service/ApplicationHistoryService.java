package com.dhara.application.service;

import com.dhara.application.dto.ApplicationHistoryResponse;
import com.dhara.application.entity.Application;
import com.dhara.application.entity.ApplicationHistory;
import com.dhara.application.entity.ApplicationStatus;
import com.dhara.application.repository.ApplicationHistoryRepository;
import com.dhara.user.entity.User;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class ApplicationHistoryService {
    private final ApplicationHistoryRepository history;

    public ApplicationHistoryService(ApplicationHistoryRepository history) {
        this.history = history;
    }

    public void append(Application application, User actor, ApplicationHistory.Action action,
                       ApplicationStatus previous, Instant now) {
        history.save(new ApplicationHistory(application, actor, action, previous, now));
    }

    public List<ApplicationHistoryResponse> list(long applicationId) {
        return history.findByApplicationIdOrderByCreatedAtAscIdAsc(applicationId).stream()
                .map(ApplicationHistoryResponse::from).toList();
    }
}
