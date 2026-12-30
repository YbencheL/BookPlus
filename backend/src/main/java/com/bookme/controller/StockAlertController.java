package com.bookme.controller;

import com.bookme.dto.StockAlertRequest;
import com.bookme.dto.StockAlertResponse;
import com.bookme.service.StockAlertService;
import com.bookme.service.StockAlertService.SubscribeResult;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@Tag(name = "Stock Alerts", description = "Public back-in-stock email subscriptions")
public class StockAlertController {

    private final StockAlertService stockAlertService;

    @PostMapping("/api/v1/books/{bookId}/stock-alerts")
    @Operation(summary = "Subscribe an email for back-in-stock alerts (idempotent)")
    public ResponseEntity<StockAlertResponse> subscribe(
            @PathVariable Long bookId,
            @Valid @RequestBody StockAlertRequest request
    ) {
        SubscribeResult result = stockAlertService.subscribe(bookId, request.email());
        HttpStatus status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result.response());
    }
}
