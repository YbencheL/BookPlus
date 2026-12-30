package com.bookme.service;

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

    @Test
    void waivesShippingAtOrAboveFreeShippingThreshold() {
        assertThat(ShippingService.FREE_SHIPPING_THRESHOLD_MAD)
                .isEqualByComparingTo(new BigDecimal("350.00"));
        assertThat(shippingService.calculateFeeForSubtotal("Casablanca", new BigDecimal("349.99")))
                .isEqualByComparingTo(new BigDecimal("20.00"));
        assertThat(shippingService.calculateFeeForSubtotal("Dakhla", new BigDecimal("0.00")))
                .isEqualByComparingTo(new BigDecimal("45.00"));
        assertThat(shippingService.calculateFeeForSubtotal("Agadir", null))
                .isEqualByComparingTo(new BigDecimal("35.00"));
        assertThat(shippingService.calculateFeeForSubtotal("Agadir", new BigDecimal("350.00")))
                .isEqualTo(new BigDecimal("0.00"));
        assertThat(shippingService.calculateFeeForSubtotal("Other", new BigDecimal("500.00")))
                .isEqualTo(new BigDecimal("0.00"));
    }
}
