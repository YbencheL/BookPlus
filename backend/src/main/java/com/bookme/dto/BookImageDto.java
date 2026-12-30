package com.bookme.dto;

import com.bookme.entity.BookImageType;

public record BookImageDto(
        Long id,
        String imageUrl,
        BookImageType imageType,
        Integer displayOrder
) {
}
