package com.livremoiplus.dto;

import com.livremoiplus.entity.BookLanguage;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "fullName is required")
        @Size(max = 150, message = "fullName must not exceed 150 characters")
        String fullName,

        @NotBlank(message = "email is required")
        @Email(message = "Please enter a valid email address")
        @Pattern(regexp = EMAIL_REGEX, message = "Please enter a valid email address")
        @Size(max = 255, message = "email must not exceed 255 characters")
        String email,

        @NotBlank(message = "password is required")
        @Size(min = 8, max = 72, message = "password must be between 8 and 72 characters")
        String password,

        @Size(max = 30, message = "phone must not exceed 30 characters")
        String phone,

        @Size(max = 100, message = "city must not exceed 100 characters")
        String city,

        BookLanguage preferredLanguage
) {
    public static final String EMAIL_REGEX = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$";
}
