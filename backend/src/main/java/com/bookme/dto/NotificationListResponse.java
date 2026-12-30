package com.bookme.dto;

import java.util.List;

public record NotificationListResponse(
        long unreadCount,
        List<NotificationDto> items
) {
}
