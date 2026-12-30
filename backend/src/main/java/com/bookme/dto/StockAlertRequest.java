package com.bookme.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record StockAlertRequest(
        @NotBlank(message = "email is required")
        @Email(message = "Please enter a valid email address")
        @Pattern(regexp = RegisterRequest.EMAIL_REGEX, message = "Please enter a valid email address")
        @Size(max = 255, message = "email must not exceed 255 characters")
        String email
) {
}
