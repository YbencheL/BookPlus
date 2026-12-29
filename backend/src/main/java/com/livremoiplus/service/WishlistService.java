package com.livremoiplus.service;

import com.livremoiplus.dto.BookSummaryDto;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.Wishlist;
import com.livremoiplus.entity.WishlistId;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.UserRepository;
import com.livremoiplus.repository.WishlistRepository;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class WishlistService {

    public record WishlistAddResult(BookSummaryDto book, boolean created) {
    }

    private final WishlistRepository wishlistRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<BookSummaryDto> getWishlist(String userEmail) {
        User user = loadUser(userEmail);
        return wishlistRepository.findAllByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(Wishlist::getBook)
                .filter(book -> book.getDeletedAt() == null)
                .map(BookService::toSummaryDto)
                .toList();
    }

    @Transactional
    public WishlistAddResult addToWishlist(String userEmail, Long bookId) {
        User user = loadUser(userEmail);
        Book book = bookRepository.findByIdAndDeletedAtIsNull(bookId)
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + bookId));

        WishlistId id = new WishlistId(user.getId(), book.getId());
        if (wishlistRepository.existsById(id)) {
            return new WishlistAddResult(BookService.toSummaryDto(book), false);
        }

        wishlistRepository.save(Wishlist.builder()
                .id(id)
                .user(user)
                .book(book)
                .build());
        return new WishlistAddResult(BookService.toSummaryDto(book), true);
    }

    @Transactional
    public void removeFromWishlist(String userEmail, Long bookId) {
        User user = loadUser(userEmail);
        WishlistId id = new WishlistId(user.getId(), bookId);
        if (wishlistRepository.existsById(id)) {
            wishlistRepository.deleteById(id);
        }
    }

    private User loadUser(String userEmail) {
        String normalized = userEmail.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
