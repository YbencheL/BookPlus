package com.livremoiplus.dto;

import com.livremoiplus.entity.PaymentMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateOrderRequest(
        @NotNull(message = "paymentMethod is required")
        PaymentMethod paymentMethod,

        @NotBlank(message = "shippingCity is required")
        @Size(max = 100, message = "shippingCity must not exceed 100 characters")
        String shippingCity,

        @NotBlank(message = "shippingAddress is required")
        @Size(max = 500, message = "shippingAddress must not exceed 500 characters")
        String shippingAddress
) {
}
