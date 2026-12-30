package com.bookme.service;

import com.bookme.dto.AuthorSummaryDto;
import com.bookme.dto.BookSummaryDto;
import com.bookme.dto.FavoriteExportItem;
import com.bookme.entity.Book;
import com.bookme.entity.User;
import com.bookme.entity.Wishlist;
import com.bookme.entity.WishlistId;
import com.bookme.exception.BadRequestException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.UserRepository;
import com.bookme.repository.WishlistRepository;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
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

    @Transactional(readOnly = true)
    public List<FavoriteExportItem> getFavoriteExportItems(String userEmail) {
        return getWishlist(userEmail).stream()
                .map(WishlistService::toExportItem)
                .toList();
    }

    @Transactional(readOnly = true)
    public byte[] exportFavoritesCsv(String userEmail) {
        return exportItemsCsv(getFavoriteExportItems(userEmail));
    }

    static byte[] exportItemsCsv(List<FavoriteExportItem> items) {
        StringBuilder csv = new StringBuilder("id,title,authors,isbn,priceMad,bookUrl\n");
        for (FavoriteExportItem item : items) {
            csv.append(escapeCsv(item.id() != null ? item.id().toString() : "")).append(',')
                    .append(escapeCsv(item.title())).append(',')
                    .append(escapeCsv(item.authors())).append(',')
                    .append(escapeCsv(item.isbn())).append(',')
                    .append(escapeCsv(item.priceMad() != null ? item.priceMad().toPlainString() : "")).append(',')
                    .append(escapeCsv(item.bookUrl()))
                    .append('\n');
        }
        return csv.toString().getBytes(StandardCharsets.UTF_8);
    }

    @Transactional(readOnly = true)
    public byte[] exportFavoritesPdf(String userEmail) {
        return FavoritesPdfGenerator.generate(getFavoriteExportItems(userEmail));
    }

    public static String validateExportFormat(String format) {
        if (format == null || format.isBlank()) {
            return "csv";
        }
        String normalized = format.trim().toLowerCase(Locale.ROOT);
        if ("csv".equals(normalized) || "pdf".equals(normalized)) {
            return normalized;
        }
        throw new BadRequestException("Invalid export format '" + format + "'. Allowed values: csv, pdf");
    }

    static String escapeCsv(String raw) {
        if (raw == null) {
            return "";
        }
        String safe = raw;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                safe = "'" + safe;
            }
        }
        if (safe.indexOf(',') >= 0 || safe.indexOf('"') >= 0 || safe.indexOf('\n') >= 0 || safe.indexOf('\r') >= 0) {
            return "\"" + safe.replace("\"", "\"\"") + "\"";
        }
        return safe;
    }

    static FavoriteExportItem toExportItem(BookSummaryDto book) {
        String authors = book.authors() == null ? "" : book.authors().stream()
                .map(AuthorSummaryDto::name)
                .filter(name -> name != null && !name.isBlank())
                .collect(Collectors.joining("; "));
        String isbn = book.isbn13() != null && !book.isbn13().isBlank()
                ? book.isbn13()
                : (book.isbn10() != null ? book.isbn10() : "");
        return new FavoriteExportItem(
                book.id(),
                book.title(),
                authors,
                isbn,
                book.priceMad(),
                "/books/" + book.id()
        );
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
