package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class ShippingServiceTest {

    private final ShippingService shippingService = new ShippingService();

    @Test
    void returnsCityListIncludingCasablancaRabatAgadirAndOther() {
        assertThat(shippingService.getCities())
                .extracting(c -> c.city())
                .contains("Casablanca", "Rabat", "Agadir", "Marrakech", "Tangier", "Other");
    }

    @Test
    void calculatesFeeCaseInsensitivelyAndFallsBackToOther() {
        assertThat(shippingService.calculateShippingFee("Casablanca"))
                .isEqualByComparingTo(new BigDecimal("20.00"));
        assertThat(shippingService.calculateShippingFee("  agadir "))
                .isEqualByComparingTo(new BigDecimal("35.00"));
        assertThat(shippingService.calculateShippingFee("Dakhla"))
                .isEqualByComparingTo(new BigDecimal("45.00"));
        assertThat(shippingService.calculateShippingFee(null))
                .isEqualByComparingTo(new BigDecimal("45.00"));
        assertThat(shippingService.calculateShippingFee("   "))
                .isEqualByComparingTo(new BigDecimal("45.00"));
    }
}
