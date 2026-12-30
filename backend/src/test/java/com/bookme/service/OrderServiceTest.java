package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.dto.CreateOrderRequest;
import com.bookme.dto.GuestOrderItemRequest;
import com.bookme.dto.GuestOrderRequest;
import com.bookme.dto.OrderDto;
import com.bookme.dto.UpdateOrderStatusRequest;
import com.bookme.entity.Book;
import com.bookme.entity.BookFormat;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.Cart;
import com.bookme.entity.CartItem;
import com.bookme.entity.Order;
import com.bookme.entity.OrderItem;
import com.bookme.entity.OrderStatus;
import com.bookme.entity.PaymentMethod;
import com.bookme.entity.User;
import com.bookme.entity.UserRole;
import com.bookme.exception.BadRequestException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.CartRepository;
import com.bookme.repository.OrderRepository;
import com.bookme.repository.UserRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private CartRepository cartRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ShippingService shippingService;

    @Mock
    private NotificationService notificationService;

    @Mock
    private RealtimeEventService realtimeEventService;

    @InjectMocks
    private OrderService orderService;

    private final User owner = User.builder()
            .id(1L)
            .fullName("Amina")
            .email("amina@bookme.ma")
            .passwordHash("hash")
            .role(UserRole.USER)
            .build();

    private final User stranger = User.builder()
            .id(2L)
            .fullName("Karim")
            .email("karim@bookme.ma")
            .passwordHash("hash")
            .role(UserRole.USER)
            .build();

    @Test
    void placeOrderCreatesSnapshotDecrementsStockComputesShippingAndClearsCart() {
        Book book = sampleBook(10L, "Dune", "149.50", 5);
        Cart cart = Cart.builder().id(50L).user(owner).build();
        cart.addItem(CartItem.builder().id(100L).book(book).quantity(2).build());

        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(1);
        when(shippingService.calculateFeeForSubtotal("Agadir", new BigDecimal("299.00")))
                .thenReturn(new BigDecimal("35.00"));
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(77L);
            return o;
        });

        OrderDto dto = orderService.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Agadir", "12 Blvd Hassan II")
        );

        assertThat(dto.id()).isEqualTo(77L);
        assertThat(dto.orderNumber()).matches("^BM-\\d{4}-[A-Z2-9]{8}$");
        assertThat(dto.status()).isEqualTo(OrderStatus.PENDING);
        assertThat(dto.paymentMethod()).isEqualTo(PaymentMethod.COD);
        assertThat(dto.subtotalMad()).isEqualByComparingTo("299.00");
        assertThat(dto.shippingCostMad()).isEqualByComparingTo("35.00");
        assertThat(dto.totalMad()).isEqualByComparingTo("334.00");
        assertThat(dto.items()).hasSize(1);
        assertThat(dto.items().getFirst().unitPriceMad()).isEqualByComparingTo("149.50");
        assertThat(cart.getItems()).isEmpty();
        verify(cartRepository).save(cart);
        verify(notificationService).emitOrderNotification(eq(owner), any(), any(), any());
        verify(realtimeEventService).publishAdminEvent(eq("order_created"), eq(dto));
    }

    @Test
    void placeOrderAppliesGiftWrapFeeAndNote() {
        Book book = sampleBook(10L, "Hyperion", "100.00", 5);
        Cart cart = Cart.builder().id(50L).user(owner).build();
        cart.addItem(CartItem.builder().id(100L).book(book).quantity(1).build());

        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(1), any(Instant.class))).thenReturn(1);
        when(shippingService.calculateFeeForSubtotal("Casablanca", new BigDecimal("100.00")))
                .thenReturn(new BigDecimal("20.00"));
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderDto dto = orderService.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Casablanca", "6 rue Kawakib", true, " Happy Birthday! ")
        );

        assertThat(dto.giftWrap()).isTrue();
        assertThat(dto.giftWrapFeeMad()).isEqualByComparingTo("15.00");
        assertThat(dto.giftNote()).isEqualTo("Happy Birthday!");
        assertThat(dto.totalMad()).isEqualByComparingTo("135.00");
    }

    @Test
    void placeGuestOrderMergesDuplicateItemsAndTracksOnlyWithMatchingEmail() {
        Book book = sampleBook(10L, "The Road", "110.00", 10);
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(book));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(3), any(Instant.class))).thenReturn(1);
        when(shippingService.calculateFeeForSubtotal("Marrakech", new BigDecimal("330.00")))
                .thenReturn(new BigDecimal("35.00"));
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(91L);
            return o;
        });

        OrderDto created = orderService.placeGuestOrder(new GuestOrderRequest(
                " Youssef ",
                " Guest@Example.com ",
                "+212600000000",
                PaymentMethod.COD,
                "Marrakech",
                "12 Ave Mohammed VI",
                true,
                "Enjoy!",
                List.of(new GuestOrderItemRequest(10L, 1), new GuestOrderItemRequest(10L, 2))
        ));

        assertThat(created.guestName()).isEqualTo("Youssef");
        assertThat(created.guestEmail()).isEqualTo("guest@example.com");
        assertThat(created.giftWrapFeeMad()).isEqualByComparingTo("15.00");
        assertThat(created.totalMad()).isEqualByComparingTo("380.00");
        verify(notificationService, never()).emitOrderNotification(any(), any(), any(), any());
        verify(realtimeEventService).publishAdminEvent(eq("order_created"), eq(created));

        Order persisted = Order.builder()
                .id(91L).orderNumber(created.orderNumber()).guestEmail("guest@example.com")
                .status(OrderStatus.PENDING).paymentMethod(PaymentMethod.COD)
                .shippingCity("Marrakech").shippingAddress("12 Ave Mohammed VI")
                .shippingCostMad(new BigDecimal("35.00")).giftWrap(true)
                .giftWrapFeeMad(new BigDecimal("15.00")).totalMad(new BigDecimal("380.00"))
                .build();
        when(orderRepository.findByOrderNumber(created.orderNumber())).thenReturn(Optional.of(persisted));

        assertThat(orderService.trackGuestOrder(created.orderNumber(), "GUEST@example.com").id()).isEqualTo(91L);
        assertThatThrownBy(() -> orderService.trackGuestOrder(created.orderNumber(), "wrong@example.com"))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> orderService.trackGuestOrder(created.orderNumber(), "   "))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void placeOrderRejectsEmptyCart() {
        Cart emptyCart = Cart.builder().id(50L).user(owner).build();
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(emptyCart));

        assertThatThrownBy(() -> orderService.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Casablanca", "6 rue Kawakib")
        )).isInstanceOf(BadRequestException.class)
                .hasMessageContaining("empty");

        verify(orderRepository, never()).save(any());
    }

    @Test
    void placeOrderFailsWhenAtomicStockDecrementReturnsZero() {
        Book book = sampleBook(10L, "Dune", "149.00", 1);
        Cart cart = Cart.builder().id(50L).user(owner).build();
        cart.addItem(CartItem.builder().id(100L).book(book).quantity(2).build());

        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(0);

        assertThatThrownBy(() -> orderService.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.CMI, "Rabat", "3 ave Atlas")
        )).isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Insufficient stock");

        verify(orderRepository, never()).save(any());
        assertThat(cart.getItems()).hasSize(1);
    }

    @Test
    void getOrderByNumberEnforcesOwnerOrAdminOnly() {
        Order order = Order.builder()
                .id(77L)
                .user(owner)
                .orderNumber("BM-2026-ABCD2345")
                .status(OrderStatus.CONFIRMED)
                .paymentMethod(PaymentMethod.COD)
                .shippingCity("Rabat")
                .shippingAddress("3 ave Atlas")
                .shippingCostMad(new BigDecimal("20.00"))
                .totalMad(new BigDecimal("169.00"))
                .createdAt(Instant.parse("2026-12-29T12:55:00Z"))
                .build();

        when(orderRepository.findByOrderNumber("BM-2026-ABCD2345")).thenReturn(Optional.of(order));
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(userRepository.findByEmailIgnoreCase("karim@bookme.ma")).thenReturn(Optional.of(stranger));

        assertThat(orderService.getOrderByNumber("bm-2026-abcd2345", "amina@bookme.ma", false).id())
                .isEqualTo(77L);
        assertThat(orderService.getOrderByNumber("BM-2026-ABCD2345", "karim@bookme.ma", true).id())
                .isEqualTo(77L);
        assertThatThrownBy(() -> orderService.getOrderByNumber("BM-2026-ABCD2345", "karim@bookme.ma", false))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void updateOrderStatusUpdatesAndReturnsDto() {
        Order order = Order.builder()
                .id(77L)
                .user(owner)
                .orderNumber("BM-2026-ABCD2345")
                .status(OrderStatus.PENDING)
                .paymentMethod(PaymentMethod.COD)
                .shippingCity("Rabat")
                .shippingAddress("3 ave Atlas")
                .shippingCostMad(new BigDecimal("20.00"))
                .totalMad(new BigDecimal("169.00"))
                .createdAt(Instant.parse("2026-12-29T12:55:00Z"))
                .build();
        when(orderRepository.findById(77L)).thenReturn(Optional.of(order));
        when(orderRepository.save(order)).thenReturn(order);

        OrderDto updated = orderService.updateOrderStatus(77L, new UpdateOrderStatusRequest(OrderStatus.SHIPPED));

        assertThat(updated.status()).isEqualTo(OrderStatus.SHIPPED);
        verify(orderRepository).save(order);
        verify(notificationService).emitOrderNotification(eq(owner), any(), any(), any());
        verify(realtimeEventService).publishAdminEvent(eq("order_updated"), eq(updated));
    }

    @Test
    void getAllOrdersReturnsNewestFirstWithCoverImageUrl() {
        Book book = sampleBook(10L, "Dune", "149.00", 5);
        book.setCoverImageUrl("https://covers.openlibrary.org/b/id/1-L.jpg");
        Order order = Order.builder()
                .id(77L)
                .user(owner)
                .orderNumber("BM-2026-ABCD2345")
                .status(OrderStatus.PENDING)
                .paymentMethod(PaymentMethod.COD)
                .shippingCity("Casablanca")
                .shippingAddress("6 rue Kawakib")
                .shippingCostMad(new BigDecimal("20.00"))
                .totalMad(new BigDecimal("169.00"))
                .createdAt(Instant.parse("2026-12-29T13:15:00Z"))
                .build();
        order.addItem(OrderItem.builder()
                .id(1L)
                .book(book)
                .quantity(1)
                .unitPriceMad(new BigDecimal("149.00"))
                .build());
        when(orderRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(order));

        List<OrderDto> orders = orderService.getAllOrders();

        assertThat(orders).hasSize(1);
        assertThat(orders.getFirst().items()).hasSize(1);
        assertThat(orders.getFirst().items().getFirst().coverImageUrl())
                .isEqualTo("https://covers.openlibrary.org/b/id/1-L.jpg");
    }

    @Test
    void placeOrderChargesShippingWhenSubtotalBelowThresholdEvenWithGiftWrap() {
        OrderService service = orderServiceWithRealShipping();
        Book book = sampleBook(10L, "Dune", "170.00", 5);
        Cart cart = Cart.builder().id(50L).user(owner).build();
        cart.addItem(CartItem.builder().id(100L).book(book).quantity(2).build());

        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(1);
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderDto dto = service.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Casablanca", "6 rue Kawakib", true, "Wrap it")
        );

        assertThat(dto.subtotalMad()).isEqualByComparingTo("340.00");
        assertThat(dto.giftWrapFeeMad()).isEqualByComparingTo("15.00");
        assertThat(dto.shippingCostMad()).isEqualByComparingTo("20.00");
        assertThat(dto.totalMad()).isEqualByComparingTo("375.00");
    }

    @Test
    void placeOrderWaivesShippingAtThresholdWithoutAndWithGiftWrap() {
        OrderService service = orderServiceWithRealShipping();
        Book book = sampleBook(10L, "Dune", "175.00", 10);
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(owner));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(1);
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        Cart cartNoWrap = Cart.builder().id(50L).user(owner).build();
        cartNoWrap.addItem(CartItem.builder().id(100L).book(book).quantity(2).build());
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cartNoWrap));

        OrderDto withoutGiftWrap = service.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Agadir", "12 Blvd Hassan II")
        );

        assertThat(withoutGiftWrap.subtotalMad()).isEqualByComparingTo("350.00");
        assertThat(withoutGiftWrap.shippingCostMad()).isEqualTo(new BigDecimal("0.00"));
        assertThat(withoutGiftWrap.giftWrapFeeMad()).isEqualTo(new BigDecimal("0.00"));
        assertThat(withoutGiftWrap.totalMad()).isEqualByComparingTo("350.00");

        Cart cartWithWrap = Cart.builder().id(51L).user(owner).build();
        cartWithWrap.addItem(CartItem.builder().id(101L).book(book).quantity(2).build());
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cartWithWrap));

        OrderDto withGiftWrap = service.placeOrder(
                "amina@bookme.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Agadir", "12 Blvd Hassan II", true, "Eid Mubarak")
        );

        assertThat(withGiftWrap.subtotalMad()).isEqualByComparingTo("350.00");
        assertThat(withGiftWrap.shippingCostMad()).isEqualTo(new BigDecimal("0.00"));
        assertThat(withGiftWrap.giftWrapFeeMad()).isEqualByComparingTo("15.00");
        assertThat(withGiftWrap.totalMad()).isEqualByComparingTo("365.00");
    }

    @Test
    void placeGuestOrderChargesShippingBelowThresholdAndWaivesAtOrAboveWithoutAndWithGiftWrap() {
        OrderService service = orderServiceWithRealShipping();
        Book book = sampleBook(10L, "Foundation", "175.00", 10);
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(book));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(1), any(Instant.class))).thenReturn(1);
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(1);
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> inv.getArgument(0));

        OrderDto belowThreshold = service.placeGuestOrder(new GuestOrderRequest(
                "Youssef", "guest@example.com", "+212600000000",
                PaymentMethod.COD, "Agadir", "12 Ave Hassan II",
                false, null, List.of(new GuestOrderItemRequest(10L, 1))
        ));
        assertThat(belowThreshold.subtotalMad()).isEqualByComparingTo("175.00");
        assertThat(belowThreshold.shippingCostMad()).isEqualByComparingTo("35.00");
        assertThat(belowThreshold.totalMad()).isEqualByComparingTo("210.00");

        Book giftBook = sampleBook(11L, "Dune Messiah", "170.00", 10);
        when(bookRepository.findByIdAndDeletedAtIsNull(11L)).thenReturn(Optional.of(giftBook));
        when(bookRepository.decrementStockIfAvailable(eq(11L), eq(2), any(Instant.class))).thenReturn(1);
        OrderDto belowThresholdWithGiftWrap = service.placeGuestOrder(new GuestOrderRequest(
                "Youssef", "guest@example.com", "+212600000000",
                PaymentMethod.COD, "Agadir", "12 Ave Hassan II",
                true, "Wrap it", List.of(new GuestOrderItemRequest(11L, 2))
        ));
        assertThat(belowThresholdWithGiftWrap.subtotalMad()).isEqualByComparingTo("340.00");
        assertThat(belowThresholdWithGiftWrap.giftWrapFeeMad()).isEqualByComparingTo("15.00");
        assertThat(belowThresholdWithGiftWrap.shippingCostMad()).isEqualByComparingTo("35.00");
        assertThat(belowThresholdWithGiftWrap.totalMad()).isEqualByComparingTo("390.00");

        OrderDto atThresholdNoWrap = service.placeGuestOrder(new GuestOrderRequest(
                "Youssef", "guest@example.com", "+212600000000",
                PaymentMethod.COD, "Agadir", "12 Ave Hassan II",
                false, null, List.of(new GuestOrderItemRequest(10L, 2))
        ));
        assertThat(atThresholdNoWrap.subtotalMad()).isEqualByComparingTo("350.00");
        assertThat(atThresholdNoWrap.shippingCostMad()).isEqualTo(new BigDecimal("0.00"));
        assertThat(atThresholdNoWrap.giftWrapFeeMad()).isEqualTo(new BigDecimal("0.00"));
        assertThat(atThresholdNoWrap.totalMad()).isEqualByComparingTo("350.00");

        OrderDto atThresholdWithWrap = service.placeGuestOrder(new GuestOrderRequest(
                "Youssef", "guest@example.com", "+212600000000",
                PaymentMethod.COD, "Oujda", "12 Ave Mohammed V",
                true, "Gift!", List.of(new GuestOrderItemRequest(10L, 2))
        ));
        assertThat(atThresholdWithWrap.subtotalMad()).isEqualByComparingTo("350.00");
        assertThat(atThresholdWithWrap.shippingCostMad()).isEqualTo(new BigDecimal("0.00"));
        assertThat(atThresholdWithWrap.giftWrapFeeMad()).isEqualByComparingTo("15.00");
        assertThat(atThresholdWithWrap.totalMad()).isEqualByComparingTo("365.00");
    }

    private OrderService orderServiceWithRealShipping() {
        return new OrderService(
                orderRepository, cartRepository, bookRepository, userRepository,
                new ShippingService(), notificationService, realtimeEventService
        );
    }

    private static Book sampleBook(Long id, String title, String price, int stock) {
        return Book.builder()
                .id(id)
                .title(title)
                .isbn13("9780441172719")
                .language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK)
                .priceMad(new BigDecimal(price))
                .stockQuantity(stock)
                .build();
    }
}
