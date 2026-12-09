package com.dhara.notice.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;

public final class NoticeDto {
    private NoticeDto() {}

    public enum Channel {
        DEMO_GAZETTE, DHARA_PUBLIC_PORTAL, DEMO_LOCAL_NOTICE_BOARD, DEMO_NEWSPAPER_RECORD
    }

    public record Draft(@NotBlank @Size(max=64) String typeCode,
                        @Size(max=180) String title, @Size(max=12000) String content) {}
    public record Revision(@NotNull @Positive Integer expectedVersion, @NotNull @PositiveOrZero Long revision,
                           @NotBlank @Size(max=180) String title, @NotBlank @Size(max=12000) String content,
                           @Size(max=1000) String remarks) {}
    public record Decision(@NotNull @Positive Integer expectedVersion, @NotNull @PositiveOrZero Long revision,
                           @Size(max=1000) String remarks) {}
    public record Publish(@NotNull @Positive Integer expectedVersion, @NotNull @PositiveOrZero Long revision,
                          @NotEmpty @Size(max=4) List<@NotNull Channel> channels, LocalDate effectiveDate,
                          LocalDate objectionDeadline, LocalDate hearingDate, @Size(max=1000) String remarks) {}
    public record Filter(@Size(max=180) String search, @Size(max=64) String typeCode,
                         @Size(max=64) String caseNumber, @Size(max=100) String state, @Size(max=100) String district,
                         LocalDate from, LocalDate to, @Pattern(regexp="UPCOMING|OPEN|DUE_SOON|EXPIRED|CLOSED") String deadlineStatus,
                         @Min(0) @Max(100000) Integer page, @Min(1) @Max(100) Integer size,
                         @Pattern(regexp="newest|oldest") String sort) {}
}
