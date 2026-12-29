package com.livremoiplus.dto;

import com.livremoiplus.entity.BookLanguage;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "fullName is required")
        @Size(max = 150, message = "fullName must not exceed 150 characters")
        String fullName,

        @Size(max = 30, message = "phone must not exceed 30 characters")
        String phone,

        @Size(max = 100, message = "city must not exceed 100 characters")
        String city,

        BookLanguage preferredLanguage
) {
}
