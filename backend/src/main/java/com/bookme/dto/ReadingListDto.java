package com.bookme.dto;

import java.time.Instant;
import java.util.List;

public record ReadingListDto(
        Long id,
        String name,
        String description,
        Instant createdAt,
        int bookCount,
        List<BookSummaryDto> books
) {
}
