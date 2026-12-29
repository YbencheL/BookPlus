package com.livremoiplus.dto;

import java.math.BigDecimal;

public record CartItemDto(
        Long id,
        Long bookId,
        String title,
        String isbn13,
        String coverImageUrl,
        BigDecimal unitPriceMad,
        Integer quantity,
        BigDecimal lineTotalMad,
        Integer availableStock,
        boolean inStock
) {
}
