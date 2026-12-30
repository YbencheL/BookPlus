package com.bookme.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import java.math.BigDecimal;

public record QuickUpdateBookRequest(
        @DecimalMin(value = "0.00", message = "priceMad must be non-negative")
        BigDecimal priceMad,

        @Min(value = 0, message = "stockQuantity must be non-negative")
        Integer stockQuantity
) {
}
