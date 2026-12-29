package com.livremoiplus.controller;

import com.livremoiplus.dto.ShippingCityDto;
import com.livremoiplus.service.ShippingService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/shipping")
@RequiredArgsConstructor
@Tag(name = "Shipping", description = "Moroccan city shipping fees and delivery estimates")
public class ShippingController {

    private final ShippingService shippingService;

    @GetMapping("/cities")
    @Operation(summary = "List supported Moroccan cities with shipping fees and estimated delivery windows")
    public List<ShippingCityDto> getCities() {
        return shippingService.getCities();
    }
}
