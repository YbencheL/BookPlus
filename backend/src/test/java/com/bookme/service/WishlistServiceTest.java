package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.dto.BookSummaryDto;
import com.bookme.entity.Book;
import com.bookme.entity.BookFormat;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.User;
import com.bookme.entity.UserRole;
import com.bookme.entity.Wishlist;
import com.bookme.entity.WishlistId;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.UserRepository;
import com.bookme.repository.WishlistRepository;
import com.bookme.service.WishlistService.WishlistAddResult;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class WishlistServiceTest {

    @Mock
    private WishlistRepository wishlistRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private WishlistService wishlistService;

    private final User user = User.builder()
            .id(1L)
            .fullName("Amina")
            .email("amina@bookme.ma")
            .passwordHash("hash")
            .role(UserRole.USER)
            .build();

    @Test
    void getWishlistFiltersOutSoftDeletedBooks() {
        Book active = sampleBook(10L, "Dune", null);
        Book deleted = sampleBook(11L, "Old Book", Instant.now());

        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(wishlistRepository.findAllByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(
                Wishlist.builder().id(new WishlistId(1L, 10L)).user(user).book(active).build(),
                Wishlist.builder().id(new WishlistId(1L, 11L)).user(user).book(deleted).build()
        ));

        List<BookSummaryDto> wishlist = wishlistService.getWishlist("Amina@BookMe.ma");

        assertThat(wishlist).extracting(BookSummaryDto::id).containsExactly(10L);
    }

    @Test
    void addToWishlistCreatesNewEntryAndIsIdempotent() {
        Book active = sampleBook(10L, "Dune", null);
        WishlistId id = new WishlistId(1L, 10L);

        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(active));
        when(wishlistRepository.existsById(id)).thenReturn(false).thenReturn(true);

        WishlistAddResult first = wishlistService.addToWishlist("amina@bookme.ma", 10L);
        assertThat(first.created()).isTrue();
        assertThat(first.book().id()).isEqualTo(10L);
        verify(wishlistRepository).save(any(Wishlist.class));

        WishlistAddResult second = wishlistService.addToWishlist("amina@bookme.ma", 10L);
        assertThat(second.created()).isFalse();
        assertThat(second.book().id()).isEqualTo(10L);
    }

    @Test
    void addToWishlistThrowsNotFoundForMissingOrSoftDeletedBook() {
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(bookRepository.findByIdAndDeletedAtIsNull(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> wishlistService.addToWishlist("amina@bookme.ma", 99L))
                .isInstanceOf(ResourceNotFoundException.class);
        verify(wishlistRepository, never()).save(any());
    }

    @Test
    void removeFromWishlistIsIdempotent() {
        WishlistId id = new WishlistId(1L, 10L);
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(wishlistRepository.existsById(id)).thenReturn(true).thenReturn(false);

        wishlistService.removeFromWishlist("amina@bookme.ma", 10L);
        verify(wishlistRepository).deleteById(id);

        wishlistService.removeFromWishlist("amina@bookme.ma", 10L);
        verify(wishlistRepository).deleteById(id);
    }

    private static Book sampleBook(Long id, String title, Instant deletedAt) {
        return Book.builder()
                .id(id)
                .title(title)
                .isbn13("9780441172719")
                .language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK)
                .priceMad(new BigDecimal("149.00"))
                .stockQuantity(3)
                .deletedAt(deletedAt)
                .build();
    }
}
