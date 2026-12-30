package com.bookme.service;

import com.bookme.client.ExternalLibraryClient;
import com.bookme.client.IsbnUtils;
import com.bookme.dto.AuthorSummaryDto;
import com.bookme.dto.BookDetailDto;
import com.bookme.dto.BookImageDto;
import com.bookme.dto.BookSummaryDto;
import com.bookme.dto.CategoryDto;
import com.bookme.dto.CreateBookRequest;
import com.bookme.dto.ExternalBookData;
import com.bookme.dto.PagedResponse;
import com.bookme.dto.QuickUpdateBookRequest;
import com.bookme.dto.UpdateBookRequest;
import com.bookme.entity.Author;
import com.bookme.entity.Book;
import com.bookme.entity.BookFormat;
import com.bookme.entity.BookImage;
import com.bookme.entity.BookImageType;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.Category;
import com.bookme.exception.BadRequestException;
import com.bookme.exception.DuplicateResourceException;
import com.bookme.exception.InvalidIsbnException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.AuthorRepository;
import com.bookme.repository.BookRepository;
import com.bookme.repository.BookSpecifications;
import com.bookme.repository.CategoryRepository;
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
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
@Slf4j
public class BookService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final int MAX_EXTERNAL_SEARCH_LIMIT = 50;
    private static final int LIVE_SEARCH_MIN_LOCAL_RESULTS = 12;
    private static final int LIVE_SEARCH_EXTERNAL_LIMIT = 20;
    private static final String DEFAULT_LIVE_CATEGORY_SLUG = "literature-fiction";
    private static final BookFormat[] DEFAULT_FORMATS = {
            BookFormat.PAPERBACK, BookFormat.HARDCOVER, BookFormat.POCKET
    };

    private final BookRepository bookRepository;
    private final AuthorRepository authorRepository;
    private final CategoryRepository categoryRepository;
    private final ExternalLibraryClient externalLibraryClient;
    private final TransactionTemplate transactionTemplate;
    private final NotificationService notificationService;
    private final RealtimeEventService realtimeEventService;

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
        return searchBooks(
                q, languages, formats, categoryId, categorySlug, null, minPrice, maxPrice, inStockOnly, sort, page, size
        );
    }

    public PagedResponse<BookSummaryDto> searchBooks(
            String q,
            List<BookLanguage> languages,
            List<BookFormat> formats,
            Long categoryId,
            String categorySlug,
            String author,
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
        String normalizedSort = normalizeSort(sort);
        boolean hasQuery = q != null && !q.isBlank();
        String trimmedQuery = hasQuery ? q.trim() : null;
        String trimmedAuthor = (author != null && !author.isBlank()) ? author.trim() : null;
        boolean rankByRelevance = hasQuery && ("relevance".equals(normalizedSort) || "newest".equals(normalizedSort));
        Sort resolvedSort = rankByRelevance ? Sort.unsorted() : resolveSort(normalizedSort);

        Specification<Book> spec = BookSpecifications.filterBooks(
                trimmedQuery, languages, formats, categoryId, categorySlug, trimmedAuthor,
                minPrice, maxPrice, inStockOnly, rankByRelevance
        );
        PageRequest pageable = PageRequest.of(safePage, safeSize, resolvedSort);

        PagedResponse<BookSummaryDto> initialResult = executeLocalSearch(spec, pageable);

        if (shouldEnrichLiveSearch(trimmedQuery, safePage, initialResult.totalElements())) {
            BookLanguage targetLang = (languages != null && languages.size() == 1) ? languages.getFirst() : null;
            int cachedCount = enrichFromOpenLibrary(trimmedQuery, targetLang, categorySlug);
            if (cachedCount > 0) {
                return executeLocalSearch(spec, pageable);
            }
        }

        return initialResult;
    }

    private PagedResponse<BookSummaryDto> executeLocalSearch(Specification<Book> spec, PageRequest pageable) {
        return transactionTemplate.execute(status -> {
            Page<BookSummaryDto> resultPage = bookRepository
                    .findAll(spec, pageable)
                    .map(BookService::toSummaryDto);
            return PagedResponse.from(resultPage);
        });
    }

    private boolean shouldEnrichLiveSearch(String trimmedQuery, int safePage, long localTotal) {
        if (trimmedQuery == null || trimmedQuery.length() < 2 || safePage != 0 || localTotal >= LIVE_SEARCH_MIN_LOCAL_RESULTS) {
            return false;
        }
        String stripped = trimmedQuery.replaceAll("[\\s-]+", "").toUpperCase(Locale.ROOT);
        boolean isExactIsbn = stripped.matches("^[0-9]{9}[0-9X]$") || stripped.matches("^[0-9]{13}$");
        return !(isExactIsbn && localTotal > 0);
    }

    private int enrichFromOpenLibrary(String query, BookLanguage targetLang, String categorySlug) {
        List<ExternalBookData> candidates;
        try {
            candidates = externalLibraryClient.searchBooks(query, targetLang, LIVE_SEARCH_EXTERNAL_LIMIT);
        } catch (Exception ex) {
            log.warn("On-demand Open Library search failed for '{}': {}", query, ex.getMessage());
            return 0;
        }

        if (candidates == null || candidates.isEmpty()) {
            return 0;
        }

        BookLanguage saveLanguage = targetLang != null ? targetLang : BookLanguage.EN;
        String resolvedCategorySlug = (categorySlug != null && !categorySlug.isBlank())
                ? categorySlug.trim().toLowerCase(Locale.ROOT)
                : DEFAULT_LIVE_CATEGORY_SLUG;

        int savedCount = 0;
        for (ExternalBookData candidate : candidates) {
            if (!ExternalLibraryClient.isCleanBookData(candidate, targetLang)) {
                continue;
            }
            try {
                if (cacheExternalBookIfNew(candidate, saveLanguage, resolvedCategorySlug)) {
                    savedCount++;
                }
            } catch (Exception ex) {
                log.warn("Failed to cache live Open Library book '{}': {}", candidate.title(), ex.getMessage());
            }
        }
        return savedCount;
    }

    boolean cacheExternalBookIfNew(ExternalBookData data, BookLanguage language, String categorySlug) {
        String isbn13 = normalizeBlank(data.isbn13());
        String isbn10 = normalizeBlank(data.isbn10());
        String openLibraryKey = truncate(normalizeBlank(data.openLibraryKey()), 100);

        if (isExternalDuplicate(isbn13, isbn10, openLibraryKey)) {
            return false;
        }

        Boolean saved = transactionTemplate.execute(status -> {
            if (isExternalDuplicate(isbn13, isbn10, openLibraryKey)) {
                return Boolean.FALSE;
            }

            Book book = buildBookFromExternalData(data, language, resolveAuthors(data.authors()));
            Category category = categoryRepository.findBySlug(categorySlug)
                    .or(() -> categoryRepository.findBySlug(DEFAULT_LIVE_CATEGORY_SLUG))
                    .orElse(null);
            if (category != null) {
                book.getCategories().add(category);
            }

            bookRepository.save(book);
            return Boolean.TRUE;
        });
        return Boolean.TRUE.equals(saved);
    }

    public static Book buildBookFromExternalData(
            ExternalBookData data, BookLanguage language, Set<Author> authors
    ) {
        String isbn13 = normalizeBlank(data.isbn13());
        String isbn10 = normalizeBlank(data.isbn10());
        String openLibraryKey = truncate(normalizeBlank(data.openLibraryKey()), 100);
        String title = truncate(data.title().trim(), 500);
        int seedHash = (openLibraryKey != null ? openLibraryKey : title).hashCode() & Integer.MAX_VALUE;
        BigDecimal priceMad = BigDecimal.valueOf(79L + (seedHash % 15) * 10L);
        int stockQuantity = 5 + (seedHash % 21);
        BookFormat format = DEFAULT_FORMATS[seedHash % DEFAULT_FORMATS.length];
        Integer year = data.publicationYear() != null && data.publicationYear() > 0 ? data.publicationYear() : null;
        Integer pages = data.pageCount() != null && data.pageCount() > 0 ? data.pageCount() : null;
        String coverUrl = truncate(normalizeBlank(data.coverImageUrl()), 1000);

        Book book = Book.builder()
                .isbn10(isbn10)
                .isbn13(isbn13)
                .openLibraryKey(openLibraryKey)
                .title(title)
                .synopsis(normalizeBlank(data.synopsis()))
                .language(language != null ? language : BookLanguage.EN)
                .format(format)
                .pageCount(pages)
                .publisher(truncate(normalizeBlank(data.publisher()), 255))
                .publicationYear(year)
                .priceMad(priceMad)
                .stockQuantity(stockQuantity)
                .coverImageUrl(coverUrl)
                .authors(authors != null ? authors : new LinkedHashSet<>())
                .build();

        if (coverUrl != null) {
            book.addImage(BookImage.builder()
                    .imageUrl(coverUrl)
                    .imageType(BookImageType.FRONT)
                    .displayOrder(0)
                    .build());
        }
        return book;
    }

    private boolean isExternalDuplicate(String isbn13, String isbn10, String openLibraryKey) {
        if (isbn13 != null && bookRepository.existsByIsbn13(isbn13)) {
            return true;
        }
        if (isbn10 != null && bookRepository.existsByIsbn10(isbn10)) {
            return true;
        }
        return openLibraryKey != null && bookRepository.existsByOpenLibraryKey(openLibraryKey);
    }

    private static String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }

    public List<ExternalBookData> searchExternalBooks(String q, int limit) {
        if (q == null || q.isBlank()) {
            throw new BadRequestException("Search query 'q' must not be blank");
        }
        int safeLimit = Math.min(Math.max(limit, 1), MAX_EXTERNAL_SEARCH_LIMIT);
        return externalLibraryClient.searchBooks(q.trim(), safeLimit);
    }

    private record BookLookupResult(BookDetailDto dto, String openLibraryKey) {
    }

    public BookDetailDto getBookById(Long id) {
        BookLookupResult loaded = transactionTemplate.execute(status -> {
            Book book = findActiveBookOrThrow(id);
            return new BookLookupResult(toDetailDto(book), book.getOpenLibraryKey());
        });
        return enrichMissingMetadataIfNeeded(loaded);
    }

    public BookDetailDto getBookByIsbn(String rawIsbn) {
        String normalizedIsbn = IsbnUtils.normalizeAndValidate(rawIsbn);
        BookLookupResult loaded = transactionTemplate.execute(status -> {
            Book book = (IsbnUtils.isIsbn13(normalizedIsbn)
                    ? bookRepository.findByIsbn13AndDeletedAtIsNull(normalizedIsbn)
                    : bookRepository.findByIsbn10AndDeletedAtIsNull(normalizedIsbn))
                    .orElseThrow(() -> new ResourceNotFoundException("Book not found for ISBN: " + normalizedIsbn));
            return new BookLookupResult(toDetailDto(book), book.getOpenLibraryKey());
        });
        return enrichMissingMetadataIfNeeded(loaded);
    }

    private BookDetailDto enrichMissingMetadataIfNeeded(BookLookupResult loaded) {
        BookDetailDto dto = loaded.dto();
        boolean missingSynopsis = dto.synopsis() == null || dto.synopsis().isBlank();
        boolean missingCover = dto.coverImageUrl() == null || dto.coverImageUrl().isBlank();
        if (!missingSynopsis && !missingCover) {
            return dto;
        }

        String fetchedSynopsis = null;
        if (missingSynopsis) {
            try {
                fetchedSynopsis = externalLibraryClient.fetchSynopsis(
                        loaded.openLibraryKey(), dto.isbn13(), dto.isbn10(), dto.title(), dto.language()
                ).orElse(null);
            } catch (Exception ex) {
                log.warn("Lazy synopsis enrichment failed for book {}: {}", dto.id(), ex.getMessage());
            }
        }

        String fetchedCover = null;
        if (missingCover) {
            String firstAuthor = (dto.authors() != null && !dto.authors().isEmpty())
                    ? dto.authors().getFirst().name()
                    : null;
            try {
                fetchedCover = externalLibraryClient.fetchCoverImageUrl(
                        loaded.openLibraryKey(), dto.isbn13(), dto.isbn10(), dto.title(), firstAuthor
                ).orElse(null);
            } catch (Exception ex) {
                log.warn("Lazy cover enrichment failed for book {}: {}", dto.id(), ex.getMessage());
            }
        }

        String finalSynopsis = normalizeBlank(fetchedSynopsis);
        String finalCover = normalizeBlank(fetchedCover);
        if (finalSynopsis == null && finalCover == null) {
            return dto;
        }

        try {
            return transactionTemplate.execute(status -> {
                Book book = bookRepository.findByIdAndDeletedAtIsNull(dto.id()).orElse(null);
                if (book == null) {
                    return dto;
                }
                boolean changed = false;
                if (finalSynopsis != null && (book.getSynopsis() == null || book.getSynopsis().isBlank())) {
                    book.setSynopsis(finalSynopsis);
                    changed = true;
                }
                if (finalCover != null && (book.getCoverImageUrl() == null || book.getCoverImageUrl().isBlank())) {
                    book.setCoverImageUrl(finalCover);
                    boolean hasFrontImage = book.getImages().stream()
                            .anyMatch(img -> img.getImageType() == BookImageType.FRONT);
                    if (!hasFrontImage) {
                        book.addImage(BookImage.builder()
                                .imageUrl(finalCover)
                                .imageType(BookImageType.FRONT)
                                .displayOrder(0)
                                .build());
                    }
                    changed = true;
                }
                if (changed) {
                    book = bookRepository.save(book);
                }
                return toDetailDto(book);
            });
        } catch (Exception ex) {
            log.warn("Failed to persist enriched metadata for book {}: {}", dto.id(), ex.getMessage());
            return dto;
        }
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

        int previousStock = book.getStockQuantity() != null ? book.getStockQuantity() : 0;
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
        int newStock = saved.getStockQuantity() != null ? saved.getStockQuantity() : 0;
        if (previousStock == 0 && newStock > 0) {
            notificationService.notifyRestockedBook(saved);
        }
        BookDetailDto dto = toDetailDto(saved);
        realtimeEventService.publishAdminEvent("stock_updated", dto);
        return dto;
    }

    @Transactional
    public BookDetailDto quickUpdateBook(Long id, QuickUpdateBookRequest request) {
        if (request.priceMad() == null && request.stockQuantity() == null) {
            throw new BadRequestException("At least one of priceMad or stockQuantity must be provided");
        }
        Book book = findActiveBookOrThrow(id);
        int previousStock = book.getStockQuantity() != null ? book.getStockQuantity() : 0;
        if (request.priceMad() != null) {
            book.setPriceMad(request.priceMad());
        }
        if (request.stockQuantity() != null) {
            book.setStockQuantity(request.stockQuantity());
        }
        Book saved = bookRepository.save(book);
        int newStock = saved.getStockQuantity() != null ? saved.getStockQuantity() : 0;
        if (previousStock == 0 && newStock > 0) {
            notificationService.notifyRestockedBook(saved);
        }
        BookDetailDto dto = toDetailDto(saved);
        realtimeEventService.publishAdminEvent("stock_updated", dto);
        return dto;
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

    private static String normalizeSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return "newest";
        }
        String normalized = sort.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "price_asc", "price_desc", "newest", "relevance" -> normalized;
            default -> throw new BadRequestException(
                    "Invalid sort parameter '" + sort + "'. Allowed values: price_asc, price_desc, newest, relevance"
            );
        };
    }

    private static Sort resolveSort(String normalizedSort) {
        return switch (normalizedSort) {
            case "price_asc" -> Sort.by(Sort.Order.asc("priceMad"), Sort.Order.asc("id"));
            case "price_desc" -> Sort.by(Sort.Order.desc("priceMad"), Sort.Order.desc("id"));
            case "newest", "relevance" -> Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
            default -> throw new BadRequestException(
                    "Invalid sort parameter '" + normalizedSort + "'. Allowed values: price_asc, price_desc, newest, relevance"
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
