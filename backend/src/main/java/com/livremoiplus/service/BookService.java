package com.livremoiplus.service;

import com.livremoiplus.client.IsbnUtils;
import com.livremoiplus.dto.AuthorSummaryDto;
import com.livremoiplus.dto.BookDetailDto;
import com.livremoiplus.dto.BookImageDto;
import com.livremoiplus.dto.BookSummaryDto;
import com.livremoiplus.dto.CategoryDto;
import com.livremoiplus.dto.CreateBookRequest;
import com.livremoiplus.dto.PagedResponse;
import com.livremoiplus.dto.UpdateBookRequest;
import com.livremoiplus.entity.Author;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookImage;
import com.livremoiplus.entity.BookImageType;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.Category;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.exception.DuplicateResourceException;
import com.livremoiplus.exception.InvalidIsbnException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.AuthorRepository;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.BookSpecifications;
import com.livremoiplus.repository.CategoryRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BookService {

    private static final int MAX_PAGE_SIZE = 100;

    private final BookRepository bookRepository;
    private final AuthorRepository authorRepository;
    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public PagedResponse<BookSummaryDto> searchBooks(
            String q,
            List<BookLanguage> languages,
            List<BookFormat> formats,
            Long categoryId,
            String categorySlug,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStockOnly,
            String sort,
            int page,
            int size
    ) {
        if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
            throw new BadRequestException("minPrice must not exceed maxPrice");
        }

        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Sort resolvedSort = resolveSort(sort);

        Specification<Book> spec = BookSpecifications.filterBooks(
                q, languages, formats, categoryId, categorySlug, minPrice, maxPrice, inStockOnly
        );

        Page<BookSummaryDto> resultPage = bookRepository
                .findAll(spec, PageRequest.of(safePage, safeSize, resolvedSort))
                .map(BookService::toSummaryDto);

        return PagedResponse.from(resultPage);
    }

    @Transactional(readOnly = true)
    public BookDetailDto getBookById(Long id) {
        Book book = findActiveBookOrThrow(id);
        return toDetailDto(book);
    }

    @Transactional(readOnly = true)
    public BookDetailDto getBookByIsbn(String rawIsbn) {
        String normalizedIsbn = IsbnUtils.normalizeAndValidate(rawIsbn);
        Book book = (IsbnUtils.isIsbn13(normalizedIsbn)
                ? bookRepository.findByIsbn13AndDeletedAtIsNull(normalizedIsbn)
                : bookRepository.findByIsbn10AndDeletedAtIsNull(normalizedIsbn))
                .orElseThrow(() -> new ResourceNotFoundException("Book not found for ISBN: " + normalizedIsbn));
        return toDetailDto(book);
    }

    @Transactional
    public BookDetailDto createBook(CreateBookRequest request) {
        String isbn10 = normalizeIsbn10(request.isbn10());
        String isbn13 = normalizeIsbn13(request.isbn13());
        ensureIsbnsAvailableForCreate(isbn10, isbn13);

        Set<Author> authors = resolveAuthors(request.authorNames());
        Set<Category> categories = resolveCategories(request.categoryIds());
        String coverImageUrl = normalizeBlank(request.coverImageUrl());

        Book book = Book.builder()
                .isbn10(isbn10)
                .isbn13(isbn13)
                .title(request.title().trim())
                .synopsis(normalizeBlank(request.synopsis()))
                .language(request.language())
                .format(request.format())
                .pageCount(request.pageCount())
                .publisher(normalizeBlank(request.publisher()))
                .publicationYear(request.publicationYear())
                .priceMad(request.priceMad())
                .stockQuantity(request.stockQuantity())
                .dimensions(normalizeBlank(request.dimensions()))
                .weightGrams(request.weightGrams())
                .coverImageUrl(coverImageUrl)
                .authors(authors)
                .categories(categories)
                .build();

        if (coverImageUrl != null) {
            book.addImage(BookImage.builder()
                    .imageUrl(coverImageUrl)
                    .imageType(BookImageType.FRONT)
                    .displayOrder(0)
                    .build());
        }

        Book saved = bookRepository.save(book);
        return toDetailDto(saved);
    }

    @Transactional
    public BookDetailDto updateBook(Long id, UpdateBookRequest request) {
        Book book = findActiveBookOrThrow(id);

        String isbn10 = normalizeIsbn10(request.isbn10());
        String isbn13 = normalizeIsbn13(request.isbn13());
        ensureIsbnsAvailableForUpdate(id, isbn10, isbn13);

        Set<Author> authors = resolveAuthors(request.authorNames());
        Set<Category> categories = resolveCategories(request.categoryIds());

        book.setIsbn10(isbn10);
        book.setIsbn13(isbn13);
        book.setTitle(request.title().trim());
        book.setSynopsis(normalizeBlank(request.synopsis()));
        book.setLanguage(request.language());
        book.setFormat(request.format());
        book.setPageCount(request.pageCount());
        book.setPublisher(normalizeBlank(request.publisher()));
        book.setPublicationYear(request.publicationYear());
        book.setPriceMad(request.priceMad());
        book.setStockQuantity(request.stockQuantity());
        book.setDimensions(normalizeBlank(request.dimensions()));
        book.setWeightGrams(request.weightGrams());
        book.setCoverImageUrl(normalizeBlank(request.coverImageUrl()));
        book.setAuthors(authors);
        book.setCategories(categories);

        Book saved = bookRepository.save(book);
        return toDetailDto(saved);
    }

    @Transactional
    public void softDeleteBook(Long id) {
        Book book = findActiveBookOrThrow(id);
        book.setDeletedAt(Instant.now());
        bookRepository.save(book);
    }

    private Book findActiveBookOrThrow(Long id) {
        return bookRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + id));
    }

    private void ensureIsbnsAvailableForCreate(String isbn10, String isbn13) {
        if (isbn13 != null && bookRepository.existsByIsbn13(isbn13)) {
            throw new DuplicateResourceException("A book with ISBN-13 " + isbn13 + " already exists");
        }
        if (isbn10 != null && bookRepository.existsByIsbn10(isbn10)) {
            throw new DuplicateResourceException("A book with ISBN-10 " + isbn10 + " already exists");
        }
    }

    private void ensureIsbnsAvailableForUpdate(Long bookId, String isbn10, String isbn13) {
        if (isbn13 != null) {
            bookRepository.findByIsbn13(isbn13)
                    .filter(existing -> !existing.getId().equals(bookId))
                    .ifPresent(existing -> {
                        throw new DuplicateResourceException("A book with ISBN-13 " + isbn13 + " already exists");
                    });
        }
        if (isbn10 != null) {
            bookRepository.findByIsbn10(isbn10)
                    .filter(existing -> !existing.getId().equals(bookId))
                    .ifPresent(existing -> {
                        throw new DuplicateResourceException("A book with ISBN-10 " + isbn10 + " already exists");
                    });
        }
    }

    private Set<Author> resolveAuthors(List<String> authorNames) {
        if (authorNames == null || authorNames.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Set<String> seenLower = new LinkedHashSet<>();
        Set<Author> authors = new LinkedHashSet<>();
        for (String rawName : authorNames) {
            String trimmed = normalizeBlank(rawName);
            if (trimmed == null) {
                continue;
            }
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

    private Set<Category> resolveCategories(List<Long> categoryIds) {
        if (categoryIds == null || categoryIds.isEmpty()) {
            return new LinkedHashSet<>();
        }
        Set<Long> uniqueIds = new LinkedHashSet<>();
        for (Long id : categoryIds) {
            if (id != null) {
                uniqueIds.add(id);
            }
        }
        if (uniqueIds.isEmpty()) {
            return new LinkedHashSet<>();
        }

        List<Category> found = categoryRepository.findAllById(uniqueIds);
        Map<Long, Category> byId = new LinkedHashMap<>();
        for (Category category : found) {
            byId.put(category.getId(), category);
        }

        List<Long> missing = uniqueIds.stream()
                .filter(id -> !byId.containsKey(id))
                .toList();
        if (!missing.isEmpty()) {
            throw new ResourceNotFoundException("Category not found with id(s): " + missing);
        }

        Set<Category> ordered = new LinkedHashSet<>();
        for (Long id : uniqueIds) {
            ordered.add(byId.get(id));
        }
        return ordered;
    }

    private static Sort resolveSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
        }
        return switch (sort.trim().toLowerCase(Locale.ROOT)) {
            case "price_asc" -> Sort.by(Sort.Order.asc("priceMad"), Sort.Order.asc("id"));
            case "price_desc" -> Sort.by(Sort.Order.desc("priceMad"), Sort.Order.desc("id"));
            case "newest" -> Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
            default -> throw new BadRequestException(
                    "Invalid sort parameter '" + sort + "'. Allowed values: price_asc, price_desc, newest"
            );
        };
    }

    private static String normalizeIsbn10(String rawIsbn10) {
        String trimmed = normalizeBlank(rawIsbn10);
        if (trimmed == null) {
            return null;
        }
        String normalized = IsbnUtils.normalizeAndValidate(trimmed);
        if (!IsbnUtils.isIsbn10(normalized)) {
            throw new InvalidIsbnException("Invalid ISBN-10 format: expected 10 characters (digits with optional trailing X)");
        }
        return normalized;
    }

    private static String normalizeIsbn13(String rawIsbn13) {
        String trimmed = normalizeBlank(rawIsbn13);
        if (trimmed == null) {
            return null;
        }
        String normalized = IsbnUtils.normalizeAndValidate(trimmed);
        if (!IsbnUtils.isIsbn13(normalized)) {
            throw new InvalidIsbnException("Invalid ISBN-13 format: expected 13 digits");
        }
        return normalized;
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    static BookSummaryDto toSummaryDto(Book book) {
        List<AuthorSummaryDto> authors = book.getAuthors().stream()
                .map(author -> new AuthorSummaryDto(author.getId(), author.getName()))
                .toList();

        List<CategoryDto> categories = book.getCategories().stream()
                .map(CategoryService::toDto)
                .toList();

        int stock = book.getStockQuantity() != null ? book.getStockQuantity() : 0;
        return new BookSummaryDto(
                book.getId(),
                book.getIsbn10(),
                book.getIsbn13(),
                book.getTitle(),
                book.getLanguage(),
                book.getFormat(),
                book.getPriceMad(),
                stock,
                stock > 0,
                book.getCoverImageUrl(),
                authors,
                categories,
                book.getCreatedAt()
        );
    }

    private static BookDetailDto toDetailDto(Book book) {
        List<AuthorSummaryDto> authors = book.getAuthors().stream()
                .map(author -> new AuthorSummaryDto(author.getId(), author.getName()))
                .toList();

        List<CategoryDto> categories = book.getCategories().stream()
                .map(CategoryService::toDto)
                .toList();

        List<BookImageDto> images = book.getImages().stream()
                .sorted(Comparator
                        .comparing(BookImage::getDisplayOrder, Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(BookImage::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(image -> new BookImageDto(
                        image.getId(),
                        image.getImageUrl(),
                        image.getImageType(),
                        image.getDisplayOrder()
                ))
                .toList();

        int stock = book.getStockQuantity() != null ? book.getStockQuantity() : 0;
        return new BookDetailDto(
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
                stock,
                stock > 0,
                book.getDimensions(),
                book.getWeightGrams(),
                book.getCoverImageUrl(),
                authors,
                categories,
                images,
                book.getCreatedAt(),
                book.getUpdatedAt()
        );
    }
}
