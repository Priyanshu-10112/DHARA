package com.dhara.user;

import com.dhara.common.exception.InvalidRequestException;
import com.dhara.common.exception.ResourceNotFoundException;
import com.dhara.user.repository.RoleRepository;
import com.dhara.user.repository.UserRepository;
import com.dhara.user.service.UserService;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class UserServiceTest {
    private final UserRepository users = mock(UserRepository.class);
    private final RoleRepository roles = mock(RoleRepository.class);
    private final UserService service = new UserService(users, roles);

    @Test
    void validRoleCanHaveNoActiveUsers() {
        when(roles.existsByCode("lao")).thenReturn(true);
        when(users.findByActiveTrueAndRoleCodeOrderById("lao")).thenReturn(List.of());

        assertThat(service.list("lao")).isEmpty();
        verify(users).findByActiveTrueAndRoleCodeOrderById("lao");
    }

    @Test
    void invalidRoleIsRejectedBeforeQueryingUsers() {
        assertThatThrownBy(() -> service.list("citizen")).isInstanceOf(InvalidRequestException.class);
        verifyNoInteractions(users);
    }

    @Test
    void unavailableUserRaisesNotFound() {
        when(users.findByIdAndActiveTrue(2)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.findActive(2)).isInstanceOf(ResourceNotFoundException.class);
    }
}
