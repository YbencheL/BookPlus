package com.livremoiplus.dto;

import java.math.BigDecimal;

public record FavoriteExportItem(
        Long id,
        String title,
        String authors,
        String isbn,
        BigDecimal priceMad,
        String bookUrl
) {
}
