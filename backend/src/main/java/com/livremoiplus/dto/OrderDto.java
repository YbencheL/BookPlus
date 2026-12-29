package com.livremoiplus.dto;

import com.livremoiplus.entity.OrderStatus;
import com.livremoiplus.entity.PaymentMethod;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record OrderDto(
        Long id,
        String orderNumber,
        OrderStatus status,
        PaymentMethod paymentMethod,
        String shippingCity,
        String shippingAddress,
        BigDecimal subtotalMad,
        BigDecimal shippingCostMad,
        BigDecimal totalMad,
        List<OrderItemDto> items,
        Instant createdAt
) {
}
