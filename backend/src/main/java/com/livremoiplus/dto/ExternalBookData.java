package com.livremoiplus.dto;

import java.util.List;

public record ExternalBookData(
        String title,
        List<String> authors,
        String publisher,
        Integer publicationYear,
        Integer pageCount,
        String synopsis,
        String isbn10,
        String isbn13,
        String coverImageUrl,
        String source,
        String openLibraryKey
) {
    public ExternalBookData(
            String title,
            List<String> authors,
            String publisher,
            Integer publicationYear,
            Integer pageCount,
            String synopsis,
            String isbn10,
            String isbn13,
            String coverImageUrl,
            String source
    ) {
        this(title, authors, publisher, publicationYear, pageCount, synopsis, isbn10, isbn13, coverImageUrl, source, null);
    }
}
