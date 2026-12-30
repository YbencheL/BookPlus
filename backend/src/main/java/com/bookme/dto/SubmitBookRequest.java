package com.bookme.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SubmitBookRequest(
        @NotBlank(message = "title is required")
        @Size(max = 255, message = "title must not exceed 255 characters")
        String title,

        @Size(max = 255, message = "author must not exceed 255 characters")
        String author,

        @Size(max = 32, message = "isbn must not exceed 32 characters")
        String isbn,

        @Size(max = 10, message = "language must not exceed 10 characters")
        String language,

        @Size(max = 1000, message = "notes must not exceed 1000 characters")
        String notes,

        @Pattern(
                regexp = "^$|" + RegisterRequest.EMAIL_REGEX,
                message = "Please enter a valid email address"
        )
        @Size(max = 255, message = "email must not exceed 255 characters")
        String email
) {
}
