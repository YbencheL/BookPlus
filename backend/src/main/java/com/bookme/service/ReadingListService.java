package com.bookme.service;

import com.bookme.dto.BookSummaryDto;
import com.bookme.dto.CreateReadingListRequest;
import com.bookme.dto.FavoriteExportItem;
import com.bookme.dto.ReadingListDto;
import com.bookme.entity.Book;
import com.bookme.entity.ReadingList;
import com.bookme.entity.ReadingListItem;
import com.bookme.entity.User;
import com.bookme.exception.DuplicateResourceException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.ReadingListItemRepository;
import com.bookme.repository.ReadingListRepository;
import com.bookme.repository.UserRepository;
import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ReadingListService {

    public record AddBookResult(BookSummaryDto book, boolean created) {
    }

    public record ReadingListExport(String filename, String format, byte[] content) {
    }

    private final ReadingListRepository readingListRepository;
    private final ReadingListItemRepository readingListItemRepository;
    private final BookRepository bookRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<ReadingListDto> getMyLists(String userEmail) {
        User user = loadUser(userEmail);
        List<ReadingList> lists = readingListRepository.findAllByUserIdOrderByCreatedAtDesc(user.getId());
        if (lists.isEmpty()) {
            return List.of();
        }

        List<Long> listIds = lists.stream().map(ReadingList::getId).toList();
        Map<Long, List<BookSummaryDto>> booksByList = new LinkedHashMap<>();
        for (ReadingListItem item : readingListItemRepository.findAllByReadingListIdInOrderByAddedAtDesc(listIds)) {
            Book book = item.getBook();
            if (book == null || book.getDeletedAt() != null) {
                continue;
            }
            booksByList
                    .computeIfAbsent(item.getReadingList().getId(), ignored -> new ArrayList<>())
                    .add(BookService.toSummaryDto(book));
        }

        return lists.stream()
                .map(list -> {
                    List<BookSummaryDto> books = booksByList.getOrDefault(list.getId(), List.of());
                    return new ReadingListDto(
                            list.getId(),
                            list.getName(),
                            list.getDescription(),
                            list.getCreatedAt(),
                            books.size(),
                            books
                    );
                })
                .toList();
    }

    @Transactional
    public ReadingListDto createList(String userEmail, CreateReadingListRequest request) {
        User user = loadUser(userEmail);
        String name = request.name().trim();
        if (readingListRepository.existsByUserIdAndNameIgnoreCase(user.getId(), name)) {
            throw new DuplicateResourceException("A reading list named '" + name + "' already exists");
        }

        ReadingList saved = readingListRepository.save(ReadingList.builder()
                .user(user)
                .name(name)
                .description(normalizeBlank(request.description()))
                .build());

        return new ReadingListDto(
                saved.getId(),
                saved.getName(),
                saved.getDescription(),
                saved.getCreatedAt(),
                0,
                List.of()
        );
    }

    @Transactional
    public void deleteList(String userEmail, Long listId) {
        User user = loadUser(userEmail);
        ReadingList list = loadOwnedList(listId, user.getId());
        readingListRepository.delete(list);
    }

    @Transactional
    public AddBookResult addBookToList(String userEmail, Long listId, Long bookId) {
        User user = loadUser(userEmail);
        ReadingList list = loadOwnedList(listId, user.getId());
        Book book = bookRepository.findByIdAndDeletedAtIsNull(bookId)
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + bookId));

        if (readingListItemRepository.existsByReadingListIdAndBookId(list.getId(), book.getId())) {
            return new AddBookResult(BookService.toSummaryDto(book), false);
        }

        readingListItemRepository.save(ReadingListItem.builder()
                .readingList(list)
                .book(book)
                .build());
        return new AddBookResult(BookService.toSummaryDto(book), true);
    }

    @Transactional
    public void removeBookFromList(String userEmail, Long listId, Long bookId) {
        User user = loadUser(userEmail);
        ReadingList list = loadOwnedList(listId, user.getId());
        readingListItemRepository.deleteByReadingListIdAndBookId(list.getId(), bookId);
    }

    @Transactional(readOnly = true)
    public ReadingListExport exportList(String userEmail, Long listId, String format) {
        String normalizedFormat = WishlistService.validateExportFormat(format);
        User user = loadUser(userEmail);
        ReadingList list = loadOwnedList(listId, user.getId());

        List<FavoriteExportItem> items = readingListItemRepository
                .findAllByReadingListIdOrderByAddedAtDesc(list.getId()).stream()
                .map(ReadingListItem::getBook)
                .filter(book -> book != null && book.getDeletedAt() == null)
                .map(BookService::toSummaryDto)
                .map(WishlistService::toExportItem)
                .toList();

        String filename = "bookme-" + slugify(list.getName(), list.getId()) + "." + normalizedFormat;
        byte[] content = "pdf".equals(normalizedFormat)
                ? FavoritesPdfGenerator.generate(items, LocalDate.now(), list.getName())
                : WishlistService.exportItemsCsv(items);
        return new ReadingListExport(filename, normalizedFormat, content);
    }

    private ReadingList loadOwnedList(Long listId, Long userId) {
        return readingListRepository.findByIdAndUserId(listId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Reading list not found with id: " + listId));
    }

    private User loadUser(String userEmail) {
        String normalized = userEmail.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static String slugify(String raw, Long fallbackId) {
        if (raw == null || raw.isBlank()) {
            return "list-" + fallbackId;
        }
        String ascii = Normalizer.normalize(raw, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (ascii.isEmpty()) {
            return "list-" + fallbackId;
        }
        return ascii.length() > 60 ? ascii.substring(0, 60).replaceAll("-+$", "") : ascii;
    }
}
