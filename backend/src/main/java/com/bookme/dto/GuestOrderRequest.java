package com.bookme.dto;

import com.bookme.entity.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record GuestOrderRequest(
        @NotBlank(message = "guestName is required")
        @Size(max = 150, message = "guestName must not exceed 150 characters")
        String guestName,

        @NotBlank(message = "guestEmail is required")
        @Email(message = "Please enter a valid email address")
        @Pattern(regexp = RegisterRequest.EMAIL_REGEX, message = "Please enter a valid email address")
        @Size(max = 255, message = "guestEmail must not exceed 255 characters")
        String guestEmail,

        @NotBlank(message = "guestPhone is required")
        @Size(max = 30, message = "guestPhone must not exceed 30 characters")
        String guestPhone,

        @NotNull(message = "paymentMethod is required")
        PaymentMethod paymentMethod,

        @NotBlank(message = "shippingCity is required")
        @Size(max = 100, message = "shippingCity must not exceed 100 characters")
        String shippingCity,

        @NotBlank(message = "shippingAddress is required")
        @Size(max = 500, message = "shippingAddress must not exceed 500 characters")
        String shippingAddress,

        Boolean giftWrap,

        @Size(max = 500, message = "giftNote must not exceed 500 characters")
        String giftNote,

        @NotEmpty(message = "items must not be empty")
        List<@Valid GuestOrderItemRequest> items
) {
}
