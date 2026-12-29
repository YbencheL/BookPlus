package com.livremoiplus.dto;

import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record BookSummaryDto(
        Long id,
        String isbn10,
        String isbn13,
        String title,
        BookLanguage language,
        BookFormat format,
        BigDecimal priceMad,
        Integer stockQuantity,
        boolean inStock,
        String coverImageUrl,
        List<AuthorSummaryDto> authors,
        List<CategoryDto> categories,
        Instant createdAt
) {
}
