package com.livremoiplus.dto;

import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record ImportBookByIsbnRequest(
        @NotNull(message = "priceMad is required")
        @DecimalMin(value = "0.00", message = "priceMad must be zero or positive")
        @Digits(integer = 8, fraction = 2, message = "priceMad must have at most 8 integer digits and 2 decimal places")
        BigDecimal priceMad,

        @NotNull(message = "stockQuantity is required")
        @Min(value = 0, message = "stockQuantity must be zero or positive")
        Integer stockQuantity,

        @NotNull(message = "language is required")
        BookLanguage language,

        @NotNull(message = "format is required")
        BookFormat format
) {
}
