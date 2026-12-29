package com.livremoiplus.dto;

public record CategoryDto(
        Long id,
        String name,
        String slug,
        Long parentId
) {
}
