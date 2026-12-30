package com.bookme.controller;

import com.bookme.dto.AdminAnalyticsDto;
import com.bookme.service.AdminAnalyticsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@Tag(name = "Admin Analytics", description = "Admin KPIs, revenue, and low-stock book alerts")
public class AdminAnalyticsController {

    private final AdminAnalyticsService adminAnalyticsService;

    @GetMapping("/api/v1/admin/analytics")
    @Operation(summary = "Get order KPIs, non-cancelled revenue, and low-stock alerts")
    public AdminAnalyticsDto getAnalytics(
            @RequestParam(defaultValue = "5") int lowStockThreshold
    ) {
        return adminAnalyticsService.getAnalytics(lowStockThreshold);
    }
}
