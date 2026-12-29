package com.livremoiplus.dto;

import java.math.BigDecimal;

public record OrderItemDto(
        Long id,
        Long bookId,
        String title,
        String isbn13,
        String coverImageUrl,
        Integer quantity,
        BigDecimal unitPriceMad,
        BigDecimal lineTotalMad
) {
}
