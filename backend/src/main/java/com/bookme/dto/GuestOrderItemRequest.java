package com.bookme.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record GuestOrderItemRequest(
        @NotNull(message = "bookId is required")
        Long bookId,

        @Min(value = 1, message = "quantity must be at least 1")
        int quantity
) {
}
