package com.livremoiplus.dto;

public record AuthorFacetDto(
        Long id,
        String name,
        long bookCount
) {
}
