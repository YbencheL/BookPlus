package com.livremoiplus.dto;

import com.livremoiplus.entity.BookImageType;

public record BookImageDto(
        Long id,
        String imageUrl,
        BookImageType imageType,
        Integer displayOrder
) {
}
