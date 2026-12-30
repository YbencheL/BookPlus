package com.bookme.dto;

import com.bookme.entity.BookLanguage;
import com.bookme.entity.UserRole;
import java.time.Instant;

public record UserProfileDto(
        Long id,
        String fullName,
        String email,
        String phone,
        String city,
        String avatarUrl,
        BookLanguage preferredLanguage,
        UserRole role,
        Instant createdAt
) {
}
