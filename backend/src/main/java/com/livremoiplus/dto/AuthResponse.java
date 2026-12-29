package com.livremoiplus.dto;

public record AuthResponse(
        String token,
        String tokenType,
        long expiresInMs,
        UserProfileDto user
) {
}
