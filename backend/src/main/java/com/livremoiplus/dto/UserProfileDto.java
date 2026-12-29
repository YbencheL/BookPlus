package com.livremoiplus.dto;

import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.UserRole;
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
