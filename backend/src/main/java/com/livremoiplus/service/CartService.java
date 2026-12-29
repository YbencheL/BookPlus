package com.livremoiplus.service;

import com.livremoiplus.dto.AddCartItemRequest;
import com.livremoiplus.dto.CartDto;
import com.livremoiplus.dto.CartItemDto;
import com.livremoiplus.dto.UpdateCartItemRequest;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.Cart;
import com.livremoiplus.entity.CartItem;
import com.livremoiplus.entity.User;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.CartItemRepository;
import com.livremoiplus.repository.CartRepository;
import com.livremoiplus.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CartService {

    private final CartRepository cartRepository;
    private final CartItemRepository cartItemRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public CartDto getCart(String userEmail) {
        User user = loadUser(userEmail);
        return cartRepository.findByUserId(user.getId())
                .map(CartService::toDto)
                .orElseGet(() -> new CartDto(null, List.of(), zeroMad(), 0));
    }

    @Transactional
    public CartDto addItem(String userEmail, AddCartItemRequest request) {
        User user = loadUser(userEmail);
        Book book = bookRepository.findByIdAndDeletedAtIsNull(request.bookId())
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + request.bookId()));

        Cart cart = cartRepository.findByUserId(user.getId())
                .orElseGet(() -> cartRepository.save(Cart.builder().user(user).build()));

        CartItem existing = cartItemRepository.findByCartIdAndBookId(cart.getId(), book.getId()).orElse(null);
        int currentQty = existing != null ? existing.getQuantity() : 0;
        long newTotalQty = (long) currentQty + request.quantity();
        int availableStock = book.getStockQuantity() != null ? book.getStockQuantity() : 0;

        if (newTotalQty > availableStock) {
            throw new BadRequestException("Insufficient stock for '" + book.getTitle() + "'");
        }

        if (existing != null) {
            existing.setQuantity((int) newTotalQty);
            cartItemRepository.save(existing);
        } else {
            CartItem item = CartItem.builder()
                    .cart(cart)
                    .book(book)
                    .quantity((int) newTotalQty)
                    .build();
            cart.addItem(item);
            cartItemRepository.save(item);
        }

        cart.setUpdatedAt(Instant.now());
        cartRepository.save(cart);
        return toDto(cart);
    }

    @Transactional
    public CartDto updateItemQuantity(String userEmail, Long itemId, UpdateCartItemRequest request) {
        User user = loadUser(userEmail);
        CartItem item = cartItemRepository.findByIdAndCartUserId(itemId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found with id: " + itemId));

        Book book = item.getBook();
        if (book.getDeletedAt() != null) {
            throw new ResourceNotFoundException("Book is no longer available");
        }

        int availableStock = book.getStockQuantity() != null ? book.getStockQuantity() : 0;
        if (request.quantity() > availableStock) {
            throw new BadRequestException("Insufficient stock for '" + book.getTitle() + "'");
        }

        item.setQuantity(request.quantity());
        cartItemRepository.save(item);

        Cart cart = item.getCart();
        cart.setUpdatedAt(Instant.now());
        cartRepository.save(cart);
        return toDto(cart);
    }

    @Transactional
    public void removeItem(String userEmail, Long itemId) {
        User user = loadUser(userEmail);
        CartItem item = cartItemRepository.findByIdAndCartUserId(itemId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Cart item not found with id: " + itemId));

        Cart cart = item.getCart();
        cart.getItems().remove(item);
        cartItemRepository.delete(item);
        cart.setUpdatedAt(Instant.now());
        cartRepository.save(cart);
    }

    private User loadUser(String userEmail) {
        String normalized = userEmail.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private static CartDto toDto(Cart cart) {
        BigDecimal subtotal = zeroMad();
        int totalItems = 0;

        List<CartItemDto> items = new java.util.ArrayList<>(cart.getItems().size());
        for (CartItem item : cart.getItems()) {
            Book book = item.getBook();
            BigDecimal unitPrice = book.getPriceMad().setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(item.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP);
            boolean active = book.getDeletedAt() == null;
            int availableStock = active && book.getStockQuantity() != null ? book.getStockQuantity() : 0;

            subtotal = subtotal.add(lineTotal);
            totalItems += item.getQuantity();

            items.add(new CartItemDto(
                    item.getId(),
                    book.getId(),
                    book.getTitle(),
                    book.getIsbn13(),
                    book.getCoverImageUrl(),
                    unitPrice,
                    item.getQuantity(),
                    lineTotal,
                    availableStock,
                    availableStock > 0
            ));
        }

        return new CartDto(cart.getId(), items, subtotal.setScale(2, RoundingMode.HALF_UP), totalItems);
    }

    private static BigDecimal zeroMad() {
        return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    }
}
