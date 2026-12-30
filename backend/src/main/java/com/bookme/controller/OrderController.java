package com.bookme.controller;

import com.bookme.dto.CreateOrderRequest;
import com.bookme.dto.GuestOrderRequest;
import com.bookme.dto.OrderDto;
import com.bookme.dto.UpdateOrderStatusRequest;
import com.bookme.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Orders", description = "Customer checkout, order tracking, and admin order fulfillment")
public class OrderController {

    private final OrderService orderService;

    @PostMapping("/orders")
    @Operation(summary = "Place an order from the current user's cart")
    public ResponseEntity<OrderDto> placeOrder(
            Authentication authentication,
            @Valid @RequestBody CreateOrderRequest request
    ) {
        OrderDto created = orderService.placeOrder(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/orders/guest")
    @Operation(summary = "Place a guest order without an account")
    public ResponseEntity<OrderDto> placeGuestOrder(@Valid @RequestBody GuestOrderRequest request) {
        OrderDto created = orderService.placeGuestOrder(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/orders/track/{orderNumber}")
    @Operation(summary = "Track a guest or customer order by order number and matching email")
    public OrderDto trackGuestOrder(
            @PathVariable String orderNumber,
            @RequestParam String email
    ) {
        return orderService.trackGuestOrder(orderNumber, email);
    }

    @GetMapping("/orders/my-orders")
    @Operation(summary = "List orders placed by the current user")
    public List<OrderDto> getMyOrders(Authentication authentication) {
        return orderService.getMyOrders(authentication.getName());
    }

    @GetMapping("/orders/{orderNumber}")
    @Operation(summary = "Get order tracking details by order number (owner or admin only)")
    public OrderDto getOrderByNumber(
            Authentication authentication,
            @PathVariable String orderNumber
    ) {
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
        return orderService.getOrderByNumber(orderNumber, authentication.getName(), isAdmin);
    }

    @GetMapping("/admin/orders")
    @Operation(summary = "List all orders newest first (admin only)")
    public List<OrderDto> getAllOrders() {
        return orderService.getAllOrders();
    }

    @PatchMapping("/admin/orders/{id}/status")
    @Operation(summary = "Update order fulfillment status (admin only)")
    public OrderDto updateOrderStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateOrderStatusRequest request
    ) {
        return orderService.updateOrderStatus(id, request);
    }
}
