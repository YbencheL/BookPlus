package com.livremoiplus.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateAddressRequest(
        @NotBlank(message = "label is required")
        @Size(max = 100, message = "label must not exceed 100 characters")
        String label,

        @NotBlank(message = "recipientName is required")
        @Size(max = 150, message = "recipientName must not exceed 150 characters")
        String recipientName,

        @NotBlank(message = "phone is required")
        @Size(max = 30, message = "phone must not exceed 30 characters")
        String phone,

        @NotBlank(message = "city is required")
        @Size(max = 100, message = "city must not exceed 100 characters")
        String city,

        @Size(max = 100, message = "region must not exceed 100 characters")
        String region,

        @Size(max = 20, message = "zipCode must not exceed 20 characters")
        String zipCode,

        @NotBlank(message = "addressLine is required")
        @Size(max = 500, message = "addressLine must not exceed 500 characters")
        String addressLine,

        boolean isDefault
) {
}
