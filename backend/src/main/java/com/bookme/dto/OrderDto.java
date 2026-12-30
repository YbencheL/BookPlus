package com.bookme.dto;

import com.bookme.entity.OrderStatus;
import com.bookme.entity.PaymentMethod;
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
        String guestName,
        String guestEmail,
        String guestPhone,
        boolean giftWrap,
        BigDecimal giftWrapFeeMad,
        String giftNote,
        BigDecimal subtotalMad,
        BigDecimal shippingCostMad,
        BigDecimal totalMad,
        List<OrderItemDto> items,
        Instant createdAt
) {
}
