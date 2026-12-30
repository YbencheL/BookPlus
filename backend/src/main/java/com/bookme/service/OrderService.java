package com.bookme.service;

import com.bookme.dto.CreateOrderRequest;
import com.bookme.dto.GuestOrderItemRequest;
import com.bookme.dto.GuestOrderRequest;
import com.bookme.dto.OrderDto;
import com.bookme.dto.OrderItemDto;
import com.bookme.dto.UpdateOrderStatusRequest;
import com.bookme.entity.Book;
import com.bookme.entity.Cart;
import com.bookme.entity.CartItem;
import com.bookme.entity.Order;
import com.bookme.entity.OrderItem;
import com.bookme.entity.OrderStatus;
import com.bookme.entity.User;
import com.bookme.exception.BadRequestException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.CartRepository;
import com.bookme.repository.OrderRepository;
import com.bookme.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.Year;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class OrderService {

    public static final BigDecimal GIFT_WRAP_FEE_MAD = new BigDecimal("15.00");

    private static final String ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int ORDER_NUMBER_SUFFIX_LENGTH = 8;
    private static final int MAX_ORDER_NUMBER_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;
    private final ShippingService shippingService;
    private final NotificationService notificationService;
    private final RealtimeEventService realtimeEventService;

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

        boolean giftWrap = Boolean.TRUE.equals(request.giftWrap());
        BigDecimal giftWrapFee = giftWrap ? GIFT_WRAP_FEE_MAD : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        Order order = Order.builder()
                .user(user)
                .orderNumber(generateUniqueOrderNumber())
                .status(OrderStatus.PENDING)
                .paymentMethod(request.paymentMethod())
                .shippingCity(request.shippingCity().trim())
                .shippingAddress(request.shippingAddress().trim())
                .giftWrap(giftWrap)
                .giftWrapFeeMad(giftWrapFee)
                .giftNote(normalizeBlank(request.giftNote()))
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

        BigDecimal shippingCost = shippingService.calculateFeeForSubtotal(order.getShippingCity(), subtotal)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.add(shippingCost).add(giftWrapFee).setScale(2, RoundingMode.HALF_UP);

        order.setShippingCostMad(shippingCost);
        order.setTotalMad(total);

        Order saved = orderRepository.save(order);

        cart.getItems().clear();
        cart.setUpdatedAt(now);
        cartRepository.save(cart);

        notificationService.emitOrderNotification(
                user,
                "Order placed: " + saved.getOrderNumber(),
                "Your order totaling " + saved.getTotalMad().toPlainString() + " MAD has been received.",
                "/orders/" + saved.getOrderNumber()
        );

        OrderDto dto = toDto(saved);
        realtimeEventService.publishAdminEvent("order_created", dto);
        return dto;
    }

    @Transactional
    public OrderDto placeGuestOrder(GuestOrderRequest request) {
        if (request.items() == null || request.items().isEmpty()) {
            throw new BadRequestException("Order items must not be empty");
        }

        Map<Long, Integer> quantitiesByBookId = new TreeMap<>();
        for (GuestOrderItemRequest item : request.items()) {
            quantitiesByBookId.merge(item.bookId(), item.quantity(), Integer::sum);
        }

        Instant now = Instant.now();
        boolean giftWrap = Boolean.TRUE.equals(request.giftWrap());
        BigDecimal giftWrapFee = giftWrap ? GIFT_WRAP_FEE_MAD : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        Order order = Order.builder()
                .user(null)
                .guestName(request.guestName().trim())
                .guestEmail(request.guestEmail().trim().toLowerCase(Locale.ROOT))
                .guestPhone(request.guestPhone().trim())
                .orderNumber(generateUniqueOrderNumber())
                .status(OrderStatus.PENDING)
                .paymentMethod(request.paymentMethod())
                .shippingCity(request.shippingCity().trim())
                .shippingAddress(request.shippingAddress().trim())
                .giftWrap(giftWrap)
                .giftWrapFeeMad(giftWrapFee)
                .giftNote(normalizeBlank(request.giftNote()))
                .createdAt(now)
                .build();

        BigDecimal subtotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        for (Map.Entry<Long, Integer> entry : quantitiesByBookId.entrySet()) {
            Long bookId = entry.getKey();
            int qty = entry.getValue();
            Book book = bookRepository.findByIdAndDeletedAtIsNull(bookId)
                    .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + bookId));

            int updated = bookRepository.decrementStockIfAvailable(book.getId(), qty, now);
            if (updated == 0) {
                throw new BadRequestException("Insufficient stock for '" + book.getTitle() + "'");
            }

            BigDecimal unitPrice = book.getPriceMad().setScale(2, RoundingMode.HALF_UP);
            subtotal = subtotal.add(unitPrice.multiply(BigDecimal.valueOf(qty)));

            order.addItem(OrderItem.builder()
                    .book(book)
                    .quantity(qty)
                    .unitPriceMad(unitPrice)
                    .build());
        }

        BigDecimal shippingCost = shippingService.calculateFeeForSubtotal(order.getShippingCity(), subtotal)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = subtotal.add(shippingCost).add(giftWrapFee).setScale(2, RoundingMode.HALF_UP);

        order.setShippingCostMad(shippingCost);
        order.setTotalMad(total);

        Order saved = orderRepository.save(order);
        OrderDto dto = toDto(saved);
        realtimeEventService.publishAdminEvent("order_created", dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public OrderDto trackGuestOrder(String orderNumber, String email) {
        String normalizedNumber = orderNumber.trim().toUpperCase(Locale.ROOT);
        if (email == null || email.isBlank()) {
            throw new ResourceNotFoundException("Order not found: " + normalizedNumber);
        }
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);
        Order order = orderRepository.findByOrderNumber(normalizedNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + normalizedNumber));

        boolean matchesGuest = order.getGuestEmail() != null
                && order.getGuestEmail().trim().toLowerCase(Locale.ROOT).equals(normalizedEmail);
        boolean matchesUser = order.getUser() != null
                && order.getUser().getEmail() != null
                && order.getUser().getEmail().trim().toLowerCase(Locale.ROOT).equals(normalizedEmail);

        if (!matchesGuest && !matchesUser) {
            throw new ResourceNotFoundException("Order not found: " + normalizedNumber);
        }
        return toDto(order);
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

        boolean isOwner = order.getUser() != null && order.getUser().getId().equals(user.getId());
        if (!isAdmin && !isOwner) {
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

        if (saved.getUser() != null) {
            notificationService.emitOrderNotification(
                    saved.getUser(),
                    "Order update: " + saved.getOrderNumber(),
                    "Your order status is now " + saved.getStatus().name() + ".",
                    "/orders/" + saved.getOrderNumber()
            );
        }
        OrderDto dto = toDto(saved);
        realtimeEventService.publishAdminEvent("order_updated", dto);
        return dto;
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
            String candidate = "BM-" + year + "-" + suffix;
            if (!orderRepository.existsByOrderNumber(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Failed to generate a unique order number");
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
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

        BigDecimal giftFee = (order.getGiftWrapFeeMad() != null ? order.getGiftWrapFeeMad() : BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        return new OrderDto(
                order.getId(),
                order.getOrderNumber(),
                order.getStatus(),
                order.getPaymentMethod(),
                order.getShippingCity(),
                order.getShippingAddress(),
                order.getGuestName(),
                order.getGuestEmail(),
                order.getGuestPhone(),
                Boolean.TRUE.equals(order.getGiftWrap()),
                giftFee,
                order.getGiftNote(),
                subtotal.setScale(2, RoundingMode.HALF_UP),
                order.getShippingCostMad().setScale(2, RoundingMode.HALF_UP),
                order.getTotalMad().setScale(2, RoundingMode.HALF_UP),
                items,
                order.getCreatedAt()
        );
    }
}
