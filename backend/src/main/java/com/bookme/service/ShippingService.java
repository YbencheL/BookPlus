package com.bookme.service;

import com.bookme.dto.ShippingCityDto;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class ShippingService {

    public static final BigDecimal FREE_SHIPPING_THRESHOLD_MAD = new BigDecimal("350.00");

    private static final ShippingCityDto OTHER_CITY =
            new ShippingCityDto("Other", new BigDecimal("45.00"), "48-96h");

    private static final List<ShippingCityDto> CITIES = List.of(
            new ShippingCityDto("Casablanca", new BigDecimal("20.00"), "24-48h"),
            new ShippingCityDto("Rabat", new BigDecimal("20.00"), "24-48h"),
            new ShippingCityDto("Agadir", new BigDecimal("35.00"), "48-72h"),
            new ShippingCityDto("Marrakech", new BigDecimal("30.00"), "24-48h"),
            new ShippingCityDto("Tangier", new BigDecimal("30.00"), "48-72h"),
            new ShippingCityDto("Fes", new BigDecimal("30.00"), "48-72h"),
            new ShippingCityDto("Meknes", new BigDecimal("30.00"), "48-72h"),
            new ShippingCityDto("Oujda", new BigDecimal("40.00"), "48-72h"),
            new ShippingCityDto("Kenitra", new BigDecimal("25.00"), "24-48h"),
            new ShippingCityDto("Tetouan", new BigDecimal("35.00"), "48-72h"),
            OTHER_CITY
    );

    private static final Map<String, BigDecimal> FEE_BY_CITY_LOWER = CITIES.stream()
            .collect(Collectors.toUnmodifiableMap(
                    dto -> dto.city().toLowerCase(Locale.ROOT),
                    ShippingCityDto::feeMad
            ));

    public List<ShippingCityDto> getCities() {
        return CITIES;
    }

    public BigDecimal calculateShippingFee(String city) {
        if (city == null || city.isBlank()) {
            return OTHER_CITY.feeMad();
        }
        return FEE_BY_CITY_LOWER.getOrDefault(city.trim().toLowerCase(Locale.ROOT), OTHER_CITY.feeMad());
    }

    public BigDecimal calculateFeeForSubtotal(String city, BigDecimal subtotalMad) {
        if (subtotalMad != null && subtotalMad.compareTo(FREE_SHIPPING_THRESHOLD_MAD) >= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return calculateShippingFee(city);
    }
}
