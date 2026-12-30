package com.bookme.dto;

import java.math.BigDecimal;

public record LowStockBookDto(
        Long id,
        String title,
        String isbn13,
        Integer stockQuantity,
        BigDecimal priceMad,
        String coverImageUrl
) {
}
