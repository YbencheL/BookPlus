package com.bookme.dto;

import com.bookme.entity.BookFormat;
import com.bookme.entity.BookLanguage;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record BookDetailDto(
        Long id,
        String isbn10,
        String isbn13,
        String title,
        String synopsis,
        BookLanguage language,
        BookFormat format,
        Integer pageCount,
        String publisher,
        Integer publicationYear,
        BigDecimal priceMad,
        Integer stockQuantity,
        boolean inStock,
        String dimensions,
        Integer weightGrams,
        String coverImageUrl,
        List<AuthorSummaryDto> authors,
        List<CategoryDto> categories,
        List<BookImageDto> images,
        Instant createdAt,
        Instant updatedAt
) {
}
