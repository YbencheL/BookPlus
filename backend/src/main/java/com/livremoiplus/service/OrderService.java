package com.livremoiplus.service;

import com.livremoiplus.dto.CreateOrderRequest;
import com.livremoiplus.dto.OrderDto;
import com.livremoiplus.dto.OrderItemDto;
import com.livremoiplus.dto.UpdateOrderStatusRequest;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.Cart;
import com.livremoiplus.entity.CartItem;
import com.livremoiplus.entity.Order;
import com.livremoiplus.entity.OrderItem;
import com.livremoiplus.entity.OrderStatus;
import com.livremoiplus.entity.User;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.CartRepository;
import com.livremoiplus.repository.OrderRepository;
import com.livremoiplus.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderService {

    private static final String ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int ORDER_NUMBER_SUFFIX_LENGTH = 8;
    private static final int MAX_ORDER_NUMBER_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final ShippingService shippingService;

    @Transactional
    public OrderDto placeOrder(String userEmail, CreateOrderRequest request) {
        User user = loadUser(userEmail);
        Cart cart = cartRepository.findByUserId(user.getId())
                .orElseThrow(() -> new BadRequestException("Cart is empty"));

        if (cart.getItems() == null || cart.getItems().isEmpty()) {
            throw new BadRequestException("Cart is empty");
        }

        Instant now = Instant.now();
        List<CartItem> sortedItems = cart.getItems().stream()
                .sorted(Comparator.comparing(item -> item.getBook().getId()))
                .toList();

        Order order = Order.builder()
                .user(user)
                .orderNumber(generateUniqueOrderNumber())
                .status(OrderStatus.PENDING)
                .paymentMethod(request.paymentMethod())
                .shippingCity(request.shippingCity().trim())
                .shippingAddress(request.shippingAddress().trim())
                .createdAt(now)
                .build();

        BigDecimal subtotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        for (CartItem cartItem : sortedItems) {
            Book book = cartItem.getBook();
            if (book.getDeletedAt() != null) {
                throw new BadRequestException("Book '" + book.getTitle() + "' is no longer available");
            }

            int updated = bookRepository.decrementStockIfAvailable(book.getId(), cartItem.getQuantity(), now);
            if (updated == 0) {
                throw new BadRequestException("Insufficient stock for '" + book.getTitle() + "'");
            }

            BigDecimal unitPrice = book.getPriceMad().setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(unitPrice.multiply(BigDecimal.valueOf(cartItem.getQuantity())));

            order.addItem(OrderItem.builder()
                    .book(book)
                    .quantity(cartItem.getQuantity())
                    .unitPriceMad(unitPrice)
                    .build());
        }

        BigDecimal shippingCost = shippingService.calculateShippingFee(order.getShippingCity())
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.add(shippingCost).setScale(2, RoundingMode.HALF_UP);

        order.setShippingCostMad(shippingCost);
        order.setTotalMad(total);

        Order saved = orderRepository.save(order);

        cart.getItems().clear();
        cart.setUpdatedAt(now);
        cartRepository.save(cart);

        return toDto(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getMyOrders(String userEmail) {
        User user = loadUser(userEmail);
        return orderRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(OrderService::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public OrderDto getOrderByNumber(String orderNumber, String userEmail, boolean isAdmin) {
        User user = loadUser(userEmail);
        String normalizedNumber = orderNumber.trim().toUpperCase(Locale.ROOT);
        Order order = orderRepository.findByOrderNumber(normalizedNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + normalizedNumber));

        if (!isAdmin && !order.getUser().getId().equals(user.getId())) {
            throw new AccessDeniedException("Access denied");
        }
        return toDto(order);
    }

    @Transactional(readOnly = true)
    public List<OrderDto> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(OrderService::toDto)
                .toList();
    }

    @Transactional
    public OrderDto updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found with id: " + orderId));
        order.setStatus(request.status());
        Order saved = orderRepository.save(order);
        return toDto(saved);
    }

    private User loadUser(String userEmail) {
        String normalized = userEmail.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private String generateUniqueOrderNumber() {
        int year = Year.now(ZoneOffset.UTC).getValue();
        for (int attempt = 0; attempt < MAX_ORDER_NUMBER_ATTEMPTS; attempt++) {
            StringBuilder suffix = new StringBuilder(ORDER_NUMBER_SUFFIX_LENGTH);
            for (int i = 0; i < ORDER_NUMBER_SUFFIX_LENGTH; i++) {
                suffix.append(ORDER_NUMBER_ALPHABET.charAt(RANDOM.nextInt(ORDER_NUMBER_ALPHABET.length())));
            }
            String candidate = "LMP-" + year + "-" + suffix;
            if (!orderRepository.existsByOrderNumber(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Failed to generate a unique order number");
    }

    private static OrderDto toDto(Order order) {
        BigDecimal subtotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        List<OrderItemDto> items = new java.util.ArrayList<>(order.getItems().size());
        for (OrderItem item : order.getItems()) {
            BigDecimal unitPrice = item.getUnitPriceMad().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(item.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(lineTotal);
            Book book = item.getBook();
            items.add(new OrderItemDto(
                    item.getId(),
                    book.getId(),
                    book.getTitle(),
                    book.getIsbn13(),
                    book.getCoverImageUrl(),
                    item.getQuantity(),
                    unitPrice,
                    lineTotal
            ));
        }

        return new OrderDto(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentMethod(),
                order.getShippingCity(),
                order.getShippingAddress(),
                subtotal.setScale(2, RoundingMode.HALF_UP),
                order.getShippingCostMad().setScale(2, RoundingMode.HALF_UP),
                order.getTotalMad().setScale(2, RoundingMode.HALF_UP),
                items,
                order.getCreatedAt()
        );
    }
}
