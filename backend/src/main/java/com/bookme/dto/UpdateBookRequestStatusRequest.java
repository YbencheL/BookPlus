package com.bookme.dto;

import com.bookme.entity.BookRequestStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateBookRequestStatusRequest(
        @NotNull(message = "status is required")
        BookRequestStatus status
) {
}
