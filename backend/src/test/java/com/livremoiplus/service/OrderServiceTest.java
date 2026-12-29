package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.CreateOrderRequest;
import com.livremoiplus.dto.OrderDto;
import com.livremoiplus.dto.UpdateOrderStatusRequest;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.Cart;
import com.livremoiplus.entity.CartItem;
import com.livremoiplus.entity.Order;
import com.livremoiplus.entity.OrderItem;
import com.livremoiplus.entity.OrderStatus;
import com.livremoiplus.entity.PaymentMethod;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.CartRepository;
import com.livremoiplus.repository.OrderRepository;
import com.livremoiplus.repository.UserRepository;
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

    @InjectMocks
    private OrderService orderService;

    private final User owner = User.builder()
            .id(1L)
            .fullName("Amina")
            .email("amina@livremoi.ma")
            .passwordHash("hash")
            .role(UserRole.USER)
            .build();

    private final User stranger = User.builder()
            .id(2L)
            .fullName("Karim")
            .email("karim@livremoi.ma")
            .passwordHash("hash")
            .role(UserRole.USER)
            .build();

    @Test
    void placeOrderCreatesSnapshotDecrementsStockComputesShippingAndClearsCart() {
        Book book = sampleBook(10L, "Dune", "149.50", 5);
        Cart cart = Cart.builder().id(50L).user(owner).build();
        cart.addItem(CartItem.builder().id(100L).book(book).quantity(2).build());

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(1);
        when(shippingService.calculateShippingFee("Agadir")).thenReturn(new BigDecimal("35.00"));
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(orderRepository.save(any(Order.class))).thenAnswer(inv -> {
            Order o = inv.getArgument(0);
            o.setId(77L);
            return o;
        });

        OrderDto dto = orderService.placeOrder(
                "amina@livremoi.ma",
                new CreateOrderRequest(PaymentMethod.COD, "Agadir", "12 Blvd Hassan II")
        );

        assertThat(dto.id()).isEqualTo(77L);
        assertThat(dto.orderNumber()).matches("^LMP-\\d{4}-[A-Z2-9]{8}$");
        assertThat(dto.status()).isEqualTo(OrderStatus.PENDING);
        assertThat(dto.paymentMethod()).isEqualTo(PaymentMethod.COD);
        assertThat(dto.subtotalMad()).isEqualByComparingTo("299.00");
        assertThat(dto.shippingCostMad()).isEqualByComparingTo("35.00");
        assertThat(dto.totalMad()).isEqualByComparingTo("334.00");
        assertThat(dto.items()).hasSize(1);
        assertThat(dto.items().getFirst().unitPriceMad()).isEqualByComparingTo("149.50");
        assertThat(cart.getItems()).isEmpty();
        verify(cartRepository).save(cart);
    }

    @Test
    void placeOrderRejectsEmptyCart() {
        Cart emptyCart = Cart.builder().id(50L).user(owner).build();
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(emptyCart));

        assertThatThrownBy(() -> orderService.placeOrder(
                "amina@livremoi.ma",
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

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(owner));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(orderRepository.existsByOrderNumber(any())).thenReturn(false);
        when(bookRepository.decrementStockIfAvailable(eq(10L), eq(2), any(Instant.class))).thenReturn(0);

        assertThatThrownBy(() -> orderService.placeOrder(
                "amina@livremoi.ma",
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
                .orderNumber("LMP-2026-ABCD2345")
                .status(OrderStatus.CONFIRMED)
                .paymentMethod(PaymentMethod.COD)
                .shippingCity("Rabat")
                .shippingAddress("3 ave Atlas")
                .shippingCostMad(new BigDecimal("20.00"))
                .totalMad(new BigDecimal("169.00"))
                .createdAt(Instant.parse("2026-12-29T12:55:00Z"))
                .build();

        when(orderRepository.findByOrderNumber("LMP-2026-ABCD2345")).thenReturn(Optional.of(order));
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(owner));
        when(userRepository.findByEmailIgnoreCase("karim@livremoi.ma")).thenReturn(Optional.of(stranger));

        assertThat(orderService.getOrderByNumber("lmp-2026-abcd2345", "amina@livremoi.ma", false).id())
                .isEqualTo(77L);
        assertThat(orderService.getOrderByNumber("LMP-2026-ABCD2345", "karim@livremoi.ma", true).id())
                .isEqualTo(77L);
        assertThatThrownBy(() -> orderService.getOrderByNumber("LMP-2026-ABCD2345", "karim@livremoi.ma", false))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void updateOrderStatusUpdatesAndReturnsDto() {
        Order order = Order.builder()
                .id(77L)
                .user(owner)
                .orderNumber("LMP-2026-ABCD2345")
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
    }

    @Test
    void getAllOrdersReturnsNewestFirstWithCoverImageUrl() {
        Book book = sampleBook(10L, "Dune", "149.00", 5);
        book.setCoverImageUrl("https://covers.openlibrary.org/b/id/1-L.jpg");
        Order order = Order.builder()
                .id(77L)
                .user(owner)
                .orderNumber("LMP-2026-ABCD2345")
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
