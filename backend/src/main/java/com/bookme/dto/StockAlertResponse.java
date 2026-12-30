package com.bookme.dto;

public record StockAlertResponse(
        Long bookId,
        String email,
        boolean subscribed
) {
}
