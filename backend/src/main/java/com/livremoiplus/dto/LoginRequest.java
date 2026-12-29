package com.livremoiplus.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record LoginRequest(
        @NotBlank(message = "email is required")
        @Email(message = "Please enter a valid email address")
        @Pattern(regexp = EMAIL_REGEX, message = "Please enter a valid email address")
        String email,

        @NotBlank(message = "password is required")
        String password
) {
    public static final String EMAIL_REGEX = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$";
}
