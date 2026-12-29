package com.livremoiplus.dto;

import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record CreateBookRequest(
        String isbn10,
        String isbn13,

        @NotBlank(message = "title is required")
        @Size(max = 500, message = "title must not exceed 500 characters")
        String title,

        String synopsis,

        @NotNull(message = "language is required")
        BookLanguage language,

        @NotNull(message = "format is required")
        BookFormat format,

        @Positive(message = "pageCount must be positive")
        Integer pageCount,

        @Size(max = 255, message = "publisher must not exceed 255 characters")
        String publisher,

        @Positive(message = "publicationYear must be positive")
        Integer publicationYear,

        @NotNull(message = "priceMad is required")
        @DecimalMin(value = "0.00", message = "priceMad must be zero or positive")
        @Digits(integer = 8, fraction = 2, message = "priceMad must have at most 8 integer digits and 2 decimal places")
        BigDecimal priceMad,

        @NotNull(message = "stockQuantity is required")
        @Min(value = 0, message = "stockQuantity must be zero or positive")
        Integer stockQuantity,

        @Size(max = 100, message = "dimensions must not exceed 100 characters")
        String dimensions,

        @Positive(message = "weightGrams must be positive")
        Integer weightGrams,

        @Size(max = 1000, message = "coverImageUrl must not exceed 1000 characters")
        String coverImageUrl,

        List<String> authorNames,
        List<Long> categoryIds
) {
}
