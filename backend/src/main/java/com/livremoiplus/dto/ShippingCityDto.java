package com.livremoiplus.dto;

import java.math.BigDecimal;

public record ShippingCityDto(
        String city,
        BigDecimal feeMad,
        String estimatedDelivery
) {
}
