package com.livremoiplus.dto;

import java.time.Instant;

public record UserAddressDto(
        Long id,
        String label,
        String recipientName,
        String phone,
        String city,
        String region,
        String zipCode,
        String addressLine,
        boolean isDefault,
        Instant createdAt
) {
}
