package com.bookme.service;

import com.bookme.dto.StockAlertResponse;
import com.bookme.entity.Book;
import com.bookme.entity.StockAlert;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.StockAlertRepository;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class StockAlertService {

    public record SubscribeResult(StockAlertResponse response, boolean created) {
    }

    private final StockAlertRepository stockAlertRepository;
    private final BookRepository bookRepository;

    @Transactional
    public SubscribeResult subscribe(Long bookId, String rawEmail) {
        Book book = bookRepository.findByIdAndDeletedAtIsNull(bookId)
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + bookId));
        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);

        var existing = stockAlertRepository.findByBookIdAndEmailIgnoreCase(book.getId(), normalizedEmail);
        if (existing.isPresent()) {
            StockAlert alert = existing.get();
            if (Boolean.TRUE.equals(alert.getNotified())) {
                alert.setNotified(Boolean.FALSE);
                stockAlertRepository.save(alert);
            }
            return new SubscribeResult(new StockAlertResponse(book.getId(), normalizedEmail, true), false);
        }

        stockAlertRepository.save(StockAlert.builder()
                .book(book)
                .email(normalizedEmail)
                .notified(Boolean.FALSE)
                .build());
        return new SubscribeResult(new StockAlertResponse(book.getId(), normalizedEmail, true), true);
    }
}
