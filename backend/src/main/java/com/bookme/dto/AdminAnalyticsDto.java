package com.bookme.dto;

import java.math.BigDecimal;
import java.util.List;

public record AdminAnalyticsDto(
        long totalOrders,
        long pendingOrders,
        BigDecimal totalRevenueMad,
        long activeBooks,
        long lowStockCount,
        List<LowStockBookDto> lowStockBooks
) {
}
