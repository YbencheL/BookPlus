package com.bookme.dto;

public record AuthorFacetDto(
        Long id,
        String name,
        long bookCount
) {
}
