package com.bookme.dto;

import com.bookme.entity.NotificationType;
import java.time.Instant;

public record NotificationDto(
        Long id,
        String title,
        String message,
        NotificationType type,
        String linkUrl,
        boolean isRead,
        Instant createdAt
) {
}
