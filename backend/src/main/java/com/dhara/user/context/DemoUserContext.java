package com.dhara.user.context;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.user.dto.UserResponse;
import com.dhara.user.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.context.annotation.RequestScope;

/** Identifies an actor for demonstration requests. The header supplies no security guarantee. */
@Component
@RequestScope
public class DemoUserContext {
    public static final String HEADER = "X-Demo-User-Id";

    private final HttpServletRequest request;
    private final UserService users;
    private UserResponse resolved;

    public DemoUserContext(HttpServletRequest request, UserService users) {
        this.request = request;
        this.users = users;
    }

    public UserResponse requireUser() {
        if (resolved == null) {
            resolved = users.findActive(readUserId());
        }
        return resolved;
    }

    private long readUserId() {
        String header = request.getHeader(HEADER);
        if (header == null || header.isBlank()) {
            throw new InvalidRequestException(HEADER + " is required.");
        }
        try {
            long id = Long.parseLong(header);
            if (id > 0) {
                return id;
            }
        } catch (NumberFormatException ignored) {
            // Report malformed and out-of-range IDs using the same API message.
        }
        throw new InvalidRequestException(HEADER + " must be a positive integer.");
    }
}
