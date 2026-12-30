package com.bookme.dto;

import com.bookme.entity.BookLanguage;
import java.util.List;

public record IsbnLookupDto(
        String isbn13,
        String isbn10,
        String title,
        List<String> authors,
        String synopsis,
        String publisher,
        Integer pageCount,
        Integer publicationYear,
        BookLanguage language,
        String coverImageUrl
) {
}
