package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.AddCartItemRequest;
import com.livremoiplus.dto.CartDto;
import com.livremoiplus.dto.UpdateCartItemRequest;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.Cart;
import com.livremoiplus.entity.CartItem;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.CartItemRepository;
import com.livremoiplus.repository.CartRepository;
import com.livremoiplus.repository.UserRepository;
import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    @Mock
    private CartRepository cartRepository;

    @Mock
    private CartItemRepository cartItemRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CartService cartService;

    private final User user = User.builder()
            .id(1L)
            .fullName("Amina")
            .email("amina@livremoi.ma")
            .passwordHash("hash")
            .role(UserRole.USER)
            .build();

    @Test
    void addItemCreatesCartAndAddsBook() {
        Book book = sampleBook(10L, "Dune", "149.00", 5);
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(book));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.empty());
        when(cartRepository.save(any(Cart.class))).thenAnswer(inv -> {
            Cart c = inv.getArgument(0);
            if (c.getId() == null) {
                c.setId(50L);
            }
            return c;
        });
        when(cartItemRepository.findByCartIdAndBookId(50L, 10L)).thenReturn(Optional.empty());
        when(cartItemRepository.save(any(CartItem.class))).thenAnswer(inv -> {
            CartItem item = inv.getArgument(0);
            item.setId(100L);
            return item;
        });

        CartDto cart = cartService.addItem("Amina@LivreMoi.ma", new AddCartItemRequest(10L, 2));

        assertThat(cart.id()).isEqualTo(50L);
        assertThat(cart.totalItems()).isEqualTo(2);
        assertThat(cart.subtotalMad()).isEqualByComparingTo("298.00");
        assertThat(cart.items()).hasSize(1);
        assertThat(cart.items().getFirst().inStock()).isTrue();
    }

    @Test
    void addItemIncrementsExistingQuantity() {
        Book book = sampleBook(10L, "Dune", "100.00", 5);
        Cart cart = Cart.builder().id(50L).user(user).build();
        CartItem existing = CartItem.builder().id(100L).cart(cart).book(book).quantity(2).build();
        cart.addItem(existing);

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(book));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCartIdAndBookId(50L, 10L)).thenReturn(Optional.of(existing));

        CartDto result = cartService.addItem("amina@livremoi.ma", new AddCartItemRequest(10L, 2));

        assertThat(existing.getQuantity()).isEqualTo(4);
        assertThat(result.totalItems()).isEqualTo(4);
        assertThat(result.subtotalMad()).isEqualByComparingTo("400.00");
    }

    @Test
    void addItemRejectsInsufficientStockAndSoftDeletedBook() {
        Book lowStock = sampleBook(10L, "Dune", "100.00", 2);
        Cart cart = Cart.builder().id(50L).user(user).build();
        CartItem existing = CartItem.builder().id(100L).cart(cart).book(lowStock).quantity(1).build();
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(lowStock));
        when(cartRepository.findByUserId(1L)).thenReturn(Optional.of(cart));
        when(cartItemRepository.findByCartIdAndBookId(50L, 10L)).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> cartService.addItem("amina@livremoi.ma", new AddCartItemRequest(10L, 2)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Insufficient stock");

        when(bookRepository.findByIdAndDeletedAtIsNull(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> cartService.addItem("amina@livremoi.ma", new AddCartItemRequest(99L, 1)))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void updateItemQuantityUpdatesOwnedItemAndEnforcesStock() {
        Book book = sampleBook(10L, "Dune", "120.00", 4);
        Cart cart = Cart.builder().id(50L).user(user).build();
        CartItem item = CartItem.builder().id(100L).cart(cart).book(book).quantity(1).build();
        cart.addItem(item);

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(cartItemRepository.findByIdAndCartUserId(100L, 1L)).thenReturn(Optional.of(item));

        CartDto updated = cartService.updateItemQuantity("amina@livremoi.ma", 100L, new UpdateCartItemRequest(3));
        assertThat(updated.totalItems()).isEqualTo(3);
        assertThat(updated.subtotalMad()).isEqualByComparingTo("360.00");

        assertThatThrownBy(() -> cartService.updateItemQuantity("amina@livremoi.ma", 100L, new UpdateCartItemRequest(5)))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Insufficient stock");
    }

    @Test
    void removeItemEnforcesOwnership() {
        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(cartItemRepository.findByIdAndCartUserId(777L, 1L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> cartService.removeItem("amina@livremoi.ma", 777L))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(cartItemRepository, never()).delete(any());

        Book book = sampleBook(10L, "Dune", "120.00", 4);
        Cart cart = Cart.builder().id(50L).user(user).build();
        CartItem owned = CartItem.builder().id(100L).cart(cart).book(book).quantity(1).build();
        cart.addItem(owned);
        when(cartItemRepository.findByIdAndCartUserId(100L, 1L)).thenReturn(Optional.of(owned));

        cartService.removeItem("amina@livremoi.ma", 100L);

        assertThat(cart.getItems()).isEmpty();
        verify(cartItemRepository).delete(owned);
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
