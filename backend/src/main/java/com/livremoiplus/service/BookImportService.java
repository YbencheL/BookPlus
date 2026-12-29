package com.livremoiplus.service;

import com.livremoiplus.client.ExternalLibraryClient;
import com.livremoiplus.client.IsbnUtils;
import com.livremoiplus.dto.AuthorSummaryDto;
import com.livremoiplus.dto.BookImageDto;
import com.livremoiplus.dto.BookImportResponse;
import com.livremoiplus.dto.ExternalBookData;
import com.livremoiplus.dto.ImportBookByIsbnRequest;
import com.livremoiplus.entity.Author;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookImage;
import com.livremoiplus.entity.BookImageType;
import com.livremoiplus.exception.DuplicateResourceException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.AuthorRepository;
import com.livremoiplus.repository.BookRepository;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
public class BookImportService {

    private final BookRepository bookRepository;
    private final AuthorRepository authorRepository;
    private final ExternalLibraryClient externalLibraryClient;
    private final TransactionTemplate transactionTemplate;

    public BookImportResponse importBookByIsbn(String rawIsbn, ImportBookByIsbnRequest request) {
        String normalizedIsbn = IsbnUtils.normalizeAndValidate(rawIsbn);
        ensureNotDuplicate(normalizedIsbn);

        ExternalBookData metadata = externalLibraryClient.fetchBookByIsbn(normalizedIsbn)
                .orElseThrow(() -> new ResourceNotFoundException("No book metadata found for ISBN: " + normalizedIsbn));

        String isbn10 = resolveIsbn10(metadata, normalizedIsbn);
        String isbn13 = resolveIsbn13(metadata, normalizedIsbn);

        return transactionTemplate.execute(status -> {
            ensureAlternateIsbnNotDuplicate(normalizedIsbn, isbn10, isbn13);

            Set<Author> authors = resolveAuthors(metadata.authors());

            Book book = Book.builder()
                    .isbn10(isbn10)
                    .isbn13(isbn13)
                    .title(metadata.title())
                    .synopsis(metadata.synopsis())
                    .language(request.language())
                    .format(request.format())
                    .pageCount(metadata.pageCount())
                    .publisher(metadata.publisher())
                    .publicationYear(metadata.publicationYear())
                    .priceMad(request.priceMad())
                    .stockQuantity(request.stockQuantity())
                    .coverImageUrl(metadata.coverImageUrl())
                    .authors(authors)
                    .build();

            if (metadata.coverImageUrl() != null && !metadata.coverImageUrl().isBlank()) {
                book.addImage(BookImage.builder()
                        .imageUrl(metadata.coverImageUrl())
                        .imageType(BookImageType.FRONT)
                        .displayOrder(0)
                        .build());
            }

            Book saved = bookRepository.save(book);
            return toResponse(saved, metadata.source());
        });
    }

    private void ensureNotDuplicate(String isbn) {
        if (IsbnUtils.isIsbn13(isbn) && bookRepository.existsByIsbn13(isbn)) {
            throw new DuplicateResourceException("A book with ISBN-13 " + isbn + " already exists");
        }
        if (IsbnUtils.isIsbn10(isbn) && bookRepository.existsByIsbn10(isbn)) {
            throw new DuplicateResourceException("A book with ISBN-10 " + isbn + " already exists");
        }
    }

    private void ensureAlternateIsbnNotDuplicate(String normalizedIsbn, String isbn10, String isbn13) {
        if (isbn13 != null && !isbn13.equals(normalizedIsbn) && bookRepository.existsByIsbn13(isbn13)) {
            throw new DuplicateResourceException("A book with ISBN-13 " + isbn13 + " already exists");
        }
        if (isbn10 != null && !isbn10.equals(normalizedIsbn) && bookRepository.existsByIsbn10(isbn10)) {
            throw new DuplicateResourceException("A book with ISBN-10 " + isbn10 + " already exists");
        }
    }

    private static String resolveIsbn10(ExternalBookData metadata, String normalizedIsbn) {
        if (metadata.isbn10() != null && IsbnUtils.isIsbn10(metadata.isbn10())) {
            return metadata.isbn10();
        }
        return IsbnUtils.isIsbn10(normalizedIsbn) ? normalizedIsbn : null;
    }

    private static String resolveIsbn13(ExternalBookData metadata, String normalizedIsbn) {
        if (metadata.isbn13() != null && IsbnUtils.isIsbn13(metadata.isbn13())) {
            return metadata.isbn13();
        }
        return IsbnUtils.isIsbn13(normalizedIsbn) ? normalizedIsbn : null;
    }

    private Set<Author> resolveAuthors(List<String> authorNames) {
        if (authorNames == null || authorNames.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Set<String> seenLower = new LinkedHashSet<>();
        Set<Author> authors = new LinkedHashSet<>();
        for (String rawName : authorNames) {
            if (rawName == null || rawName.isBlank()) {
                continue;
            }
            String trimmed = rawName.trim();
            String truncated = trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
            if (!seenLower.add(truncated.toLowerCase(Locale.ROOT))) {
                continue;
            }
            Author author = authorRepository.findFirstByNameIgnoreCase(truncated)
                    .orElseGet(() -> authorRepository.save(Author.builder().name(truncated).build()));
            authors.add(author);
        }
        return authors;
    }

    private static BookImportResponse toResponse(Book book, String metadataSource) {
        List<AuthorSummaryDto> authors = book.getAuthors().stream()
                .map(author -> new AuthorSummaryDto(author.getId(), author.getName()))
                .toList();

        List<BookImageDto> images = book.getImages().stream()
                .map(image -> new BookImageDto(
                        image.getId(),
                        image.getImageUrl(),
                        image.getImageType(),
                        image.getDisplayOrder()
                ))
                .toList();

        return new BookImportResponse(
                book.getId(),
                book.getIsbn10(),
                book.getIsbn13(),
                book.getTitle(),
                book.getSynopsis(),
                book.getLanguage(),
                book.getFormat(),
                book.getPageCount(),
                book.getPublisher(),
                book.getPublicationYear(),
                book.getPriceMad(),
                book.getStockQuantity(),
                book.getDimensions(),
                book.getWeightGrams(),
                book.getCoverImageUrl(),
                authors,
                images,
                metadataSource,
                book.getCreatedAt(),
                book.getUpdatedAt()
        );
    }
}
