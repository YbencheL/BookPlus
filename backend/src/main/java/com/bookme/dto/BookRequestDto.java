package com.bookme.dto;

import com.bookme.entity.BookRequestStatus;
import java.time.Instant;

public record BookRequestDto(
        Long id,
        Long userId,
        String title,
        String author,
        String isbn,
        String language,
        String notes,
        String email,
        BookRequestStatus status,
        Instant createdAt
) {
}
