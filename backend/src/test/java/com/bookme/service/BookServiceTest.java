package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.client.ExternalLibraryClient;
import com.bookme.dto.BookDetailDto;
import com.bookme.dto.BookSummaryDto;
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
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Mockito;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

@ExtendWith(MockitoExtension.class)
class BookServiceTest {

    @Mock
    private BookRepository bookRepository;

    @Mock
    private AuthorRepository authorRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private ExternalLibraryClient externalLibraryClient;

    @Mock
    private TransactionTemplate transactionTemplate;

    @Mock
    private NotificationService notificationService;

    @Mock
    private RealtimeEventService realtimeEventService;

    @InjectMocks
    private BookService bookService;

    @BeforeEach
    void setUpTransactions() {
        lenient().when(transactionTemplate.execute(any())).thenAnswer(inv -> {
            TransactionCallback<?> callback = inv.getArgument(0);
            return callback.doInTransaction(null);
        });
    }

    @Test
    @SuppressWarnings("unchecked")
    void searchBooksClampsPaginationAndAppliesPriceAscSort() {
        Book book = sampleBook(10L, "Dune", "9780441172719", 5);
        when(bookRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(book), PageRequest.of(0, 100), 1));

        PagedResponse<BookSummaryDto> response = bookService.searchBooks(
                "dune",
                List.of(BookLanguage.EN),
                List.of(BookFormat.PAPERBACK),
                1L,
                "fiction",
                new BigDecimal("50.00"),
                new BigDecimal("300.00"),
                true,
                "price_asc",
                -2,
                500
        );

        assertThat(response.content()).hasSize(1);
        assertThat(response.content().getFirst().inStock()).isTrue();
        assertThat(response.totalElements()).isEqualTo(1);
        assertThat(response.last()).isTrue();
        assertThat(response.hasNext()).isFalse();

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(bookRepository).findAll(any(Specification.class), pageableCaptor.capture());
        Pageable captured = pageableCaptor.getValue();
        assertThat(captured.getPageNumber()).isZero();
        assertThat(captured.getPageSize()).isEqualTo(100);
        assertThat(captured.getSort().getOrderFor("priceMad")).isNotNull();
        assertThat(captured.getSort().getOrderFor("priceMad").getDirection()).isEqualTo(Sort.Direction.ASC);
    }

    @Test
    @SuppressWarnings("unchecked")
    void searchBooksSetsHasNextAndUsesRelevanceRankingForSearchQueries() {
        Book book = sampleBook(10L, "The Fall of Hyperion", "9780553288209", 5);
        when(bookRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(book), PageRequest.of(0, 30), 31));

        PagedResponse<BookSummaryDto> response = bookService.searchBooks(
                "fall hyperion", null, null, null, null, null, null, null, "relevance", 0, 30
        );

        assertThat(response.size()).isEqualTo(30);
        assertThat(response.hasNext()).isTrue();
        assertThat(response.last()).isFalse();

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(bookRepository).findAll(any(Specification.class), pageableCaptor.capture());
        assertThat(pageableCaptor.getValue().getSort().isUnsorted()).isTrue();
    }

    @Test
    @SuppressWarnings("unchecked")
    void searchBooksEnrichesFromOpenLibraryWhenLocalResultsLowAndRequeriesLocalDb() {
        Book monteCristo = sampleBook(77L, "The Count of Monte Cristo", "9780140449266", 15);
        when(bookRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 30), 0))
                .thenReturn(new PageImpl<>(List.of(monteCristo), PageRequest.of(0, 30), 1));

        ExternalBookData clean = new ExternalBookData(
                "The Count of Monte Cristo", List.of("Alexandre Dumas"), "Penguin Classics", 1844, 1276,
                null, "0140449264", "9780140449266", "https://covers.openlibrary.org/b/id/8231990-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_MC_W"
        );
        ExternalBookData spam = new ExternalBookData(
                "Earn2Trade Discount Code BONUS99 - 60% Off", List.of("Unknown Author"), null, 2025, null,
                null, null, null, null, ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_SPAM_W"
        );
        when(externalLibraryClient.searchBooks("count of", null, 20)).thenReturn(List.of(spam, clean));
        when(bookRepository.existsByIsbn13("9780140449266")).thenReturn(false);
        when(bookRepository.existsByIsbn10("0140449264")).thenReturn(false);
        when(bookRepository.existsByOpenLibraryKey("/works/OL_MC_W")).thenReturn(false);
        when(authorRepository.findFirstByNameIgnoreCase("Alexandre Dumas")).thenReturn(Optional.empty());
        when(authorRepository.save(any(Author.class))).thenAnswer(inv -> inv.getArgument(0));
        when(categoryRepository.findBySlug("literature-fiction"))
                .thenReturn(Optional.of(Category.builder().id(1L).name("Literature & Fiction").slug("literature-fiction").build()));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        PagedResponse<BookSummaryDto> response = bookService.searchBooks(
                "count of", null, null, null, null, null, null, null, "relevance", 0, 30
        );

        assertThat(response.totalElements()).isEqualTo(1);
        assertThat(response.content()).extracting(BookSummaryDto::title)
                .containsExactly("The Count of Monte Cristo");
        verify(externalLibraryClient).searchBooks("count of", null, 20);
        verify(bookRepository, times(2)).findAll(any(Specification.class), any(Pageable.class));
        verify(bookRepository, times(1)).save(any(Book.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void searchBooksSwallowsUpstreamFailureAndSkipsWhenPageGtZeroOrEnoughLocalResults() {
        Book local = sampleBook(1L, "Hyperion", "9780553283686", 5);
        when(bookRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(local), PageRequest.of(0, 30), 1));
        when(externalLibraryClient.searchBooks("hyperion", BookLanguage.EN, 20))
                .thenThrow(new RuntimeException("Open Library timeout"));

        PagedResponse<BookSummaryDto> fallback = bookService.searchBooks(
                "hyperion", List.of(BookLanguage.EN), null, null, null, null, null, null, "relevance", 0, 30
        );
        assertThat(fallback.totalElements()).isEqualTo(1);

        when(bookRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(local), PageRequest.of(1, 30), 31));
        bookService.searchBooks("hyperion", null, null, null, null, null, null, null, "relevance", 1, 30);

        when(bookRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(Collections.nCopies(15, local), PageRequest.of(0, 30), 15));
        bookService.searchBooks("hyperion", null, null, null, null, null, null, null, "relevance", 0, 30);

        verify(externalLibraryClient, times(1)).searchBooks(any(), any(), eq(20));
    }

    @Test
    void searchExternalBooksValidatesBlankQueryAndClampsLimit() {
        assertThatThrownBy(() -> bookService.searchExternalBooks("   ", 10))
                .isInstanceOf(BadRequestException.class);

        ExternalBookData match = new ExternalBookData(
                "Hyperion", List.of("Dan Simmons"), "Bantam", 1989, 482,
                null, null, "9780553283686", "https://covers.openlibrary.org/b/id/1-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL1W"
        );
        when(externalLibraryClient.searchBooks("hyperion", 50)).thenReturn(List.of(match));

        List<ExternalBookData> results = bookService.searchExternalBooks("  hyperion  ", 999);
        assertThat(results).hasSize(1);
        verify(externalLibraryClient).searchBooks("hyperion", 50);
    }

    @Test
    void searchBooksRejectsRatingDescSortAndInvalidPriceRange() {
        assertThatThrownBy(() -> bookService.searchBooks(
                null, null, null, null, null, null, null, null, "rating_desc", 0, 20
        )).isInstanceOf(BadRequestException.class);

        assertThatThrownBy(() -> bookService.searchBooks(
                null, null, null, null, null,
                new BigDecimal("200.00"), new BigDecimal("100.00"),
                null, "newest", 0, 20
        )).isInstanceOf(BadRequestException.class);
    }

    @Test
    void getBookByIdReturnsActiveBookWithSortedImages() {
        Book book = sampleBook(1L, "Dune", "9780441172719", 3);
        book.addImage(BookImage.builder()
                .id(20L).imageUrl("/uploads/books/b.jpg").imageType(BookImageType.IRL_PHOTO).displayOrder(2).build());
        book.addImage(BookImage.builder()
                .id(10L).imageUrl("/uploads/books/a.jpg").imageType(BookImageType.FRONT).displayOrder(0).build());

        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(book));

        BookDetailDto detail = bookService.getBookById(1L);

        assertThat(detail.title()).isEqualTo("Dune");
        assertThat(detail.inStock()).isTrue();
        assertThat(detail.images()).extracting(img -> img.displayOrder()).containsExactly(0, 2);
    }

    @Test
    void getBookByIdLazilyEnrichesAndPersistsMissingSynopsisAndSwallowsErrors() {
        Book book = sampleBook(1L, "Hyperion", "9780553283686", 4);
        book.setOpenLibraryKey("/works/OL1963268W");
        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(book));
        when(externalLibraryClient.fetchSynopsis("/works/OL1963268W", "9780553283686", null, "Hyperion", BookLanguage.EN))
                .thenReturn(Optional.of("Seven pilgrims travel to the Time Tombs."));
        when(bookRepository.save(book)).thenReturn(book);

        BookDetailDto enriched = bookService.getBookById(1L);

        assertThat(enriched.synopsis()).isEqualTo("Seven pilgrims travel to the Time Tombs.");
        verify(bookRepository).save(book);

        // Already populated -> no second HTTP call
        BookDetailDto cached = bookService.getBookById(1L);
        assertThat(cached.synopsis()).isEqualTo("Seven pilgrims travel to the Time Tombs.");
        verify(externalLibraryClient, times(1)).fetchSynopsis(any(), any(), any(), any(), any());

        // Upstream error swallowed cleanly
        Book errorBook = sampleBook(2L, "Endymion", "9780553572940", 3);
        when(bookRepository.findByIdAndDeletedAtIsNull(2L)).thenReturn(Optional.of(errorBook));
        when(externalLibraryClient.fetchSynopsis(null, "9780553572940", null, "Endymion", BookLanguage.EN))
                .thenThrow(new RuntimeException("Open Library down"));

        BookDetailDto safe = bookService.getBookById(2L);
        assertThat(safe.title()).isEqualTo("Endymion");
        assertThat(safe.synopsis()).isNull();
    }

    @Test
    void getBookByIdLazilyEnrichesMissingCoverWithFrontImageAndSwallowsErrors() {
        Book book = sampleBook(10L, "Vingt mille lieues sous les mers", "9782253006329", 15);
        book.setAuthors(Set.of(Author.builder().id(3L).name("Jules Verne").build()));
        book.setSynopsis("Classic underwater adventure.");
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(book));
        when(externalLibraryClient.fetchCoverImageUrl(null, "9782253006329", null, "Vingt mille lieues sous les mers", "Jules Verne"))
                .thenReturn(Optional.of("https://covers.openlibrary.org/b/id/777-L.jpg"));
        when(bookRepository.save(book)).thenReturn(book);

        BookDetailDto enriched = bookService.getBookById(10L);

        assertThat(enriched.coverImageUrl()).isEqualTo("https://covers.openlibrary.org/b/id/777-L.jpg");
        assertThat(enriched.images()).hasSize(1);
        assertThat(enriched.images().getFirst().imageType()).isEqualTo(BookImageType.FRONT);
        assertThat(enriched.images().getFirst().displayOrder()).isZero();
        verify(bookRepository).save(book);

        Book errorBook = sampleBook(11L, "Coverless Book", "9780000000001", 2);
        errorBook.setSynopsis("Has synopsis.");
        when(bookRepository.findByIdAndDeletedAtIsNull(11L)).thenReturn(Optional.of(errorBook));
        when(externalLibraryClient.fetchCoverImageUrl(null, "9780000000001", null, "Coverless Book", null))
                .thenThrow(new RuntimeException("Upstream cover timeout"));

        BookDetailDto safe = bookService.getBookById(11L);
        assertThat(safe.coverImageUrl()).isNull();
        assertThat(safe.images()).isEmpty();
    }

    @Test
    void getBookByIsbnNormalizesAndQueriesActiveBook() {
        Book book = sampleBook(1L, "Le Petit Prince", "9782070612758", 0);
        when(bookRepository.findByIsbn13AndDeletedAtIsNull("9782070612758")).thenReturn(Optional.of(book));

        BookDetailDto detail = bookService.getBookByIsbn("978-2-07-061275-8");

        assertThat(detail.isbn13()).isEqualTo("9782070612758");
        assertThat(detail.inStock()).isFalse();
    }

    @Test
    void createBookNormalizesIsbnsLinksCategoriesAndCreatesFrontImage() {
        Category fiction = Category.builder().id(2L).name("Fiction").slug("fiction").build();
        Author existingAuthor = Author.builder().id(7L).name("Frank Herbert").build();
        CreateBookRequest request = new CreateBookRequest(
                "0-441-17271-7",
                "978-0-441-17271-9",
                "  Dune  ",
                "Epic sci-fi",
                BookLanguage.EN,
                BookFormat.PAPERBACK,
                896,
                "Ace",
                1990,
                new BigDecimal("149.00"),
                10,
                "13 x 20 cm",
                450,
                "https://example.com/dune.jpg",
                List.of("Frank Herbert", "frank herbert"),
                List.of(2L)
        );

        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(false);
        when(bookRepository.existsByIsbn10("0441172717")).thenReturn(false);
        when(authorRepository.findFirstByNameIgnoreCase("Frank Herbert")).thenReturn(Optional.of(existingAuthor));
        when(categoryRepository.findAllById(Set.of(2L))).thenReturn(List.of(fiction));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> {
            Book b = inv.getArgument(0);
            b.setId(55L);
            return b;
        });

        BookDetailDto created = bookService.createBook(request);

        assertThat(created.id()).isEqualTo(55L);
        assertThat(created.isbn10()).isEqualTo("0441172717");
        assertThat(created.isbn13()).isEqualTo("9780441172719");
        assertThat(created.title()).isEqualTo("Dune");
        assertThat(created.authors()).hasSize(1);
        assertThat(created.categories()).extracting(c -> c.slug()).containsExactly("fiction");
        assertThat(created.images()).hasSize(1);
        assertThat(created.images().getFirst().imageType()).isEqualTo(BookImageType.FRONT);
    }

    @Test
    void createBookRejectsDuplicateIsbnAndUnknownCategoryAndMismatchedIsbnLength() {
        CreateBookRequest duplicateReq = new CreateBookRequest(
                null, "9780441172719", "Dune", null, BookLanguage.EN, BookFormat.PAPERBACK,
                null, null, null, new BigDecimal("100.00"), 1, null, null, null, null, null
        );
        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(true);

        assertThatThrownBy(() -> bookService.createBook(duplicateReq))
                .isInstanceOf(DuplicateResourceException.class);

        CreateBookRequest missingCategoryReq = new CreateBookRequest(
                null, null, "No Cat", null, BookLanguage.FR, BookFormat.POCKET,
                null, null, null, new BigDecimal("50.00"), 2, null, null, null, null, List.of(99L)
        );
        when(categoryRepository.findAllById(Set.of(99L))).thenReturn(List.of());

        assertThatThrownBy(() -> bookService.createBook(missingCategoryReq))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("99");

        CreateBookRequest wrongLengthIsbn10 = new CreateBookRequest(
                "9780441172719", null, "Wrong", null, BookLanguage.EN, BookFormat.PAPERBACK,
                null, null, null, new BigDecimal("50.00"), 1, null, null, null, null, null
        );
        assertThatThrownBy(() -> bookService.createBook(wrongLengthIsbn10))
                .isInstanceOf(InvalidIsbnException.class);
    }

    @Test
    void updateBookRejectsCollisionWithAnotherBook() {
        Book current = sampleBook(1L, "Book A", "9780441172719", 4);
        Book other = sampleBook(2L, "Book B", "9782070612758", 4);
        UpdateBookRequest request = new UpdateBookRequest(
                null, "9782070612758", "Book A Updated", null, BookLanguage.FR, BookFormat.PAPERBACK,
                null, null, null, new BigDecimal("120.00"), 4, null, null, null, null, null
        );

        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(current));
        when(bookRepository.findByIsbn13("9782070612758")).thenReturn(Optional.of(other));

        assertThatThrownBy(() -> bookService.updateBook(1L, request))
                .isInstanceOf(DuplicateResourceException.class);
        verify(bookRepository, never()).save(any());
    }

    @Test
    void softDeleteSetsDeletedAtAndPreservesTitle() {
        Book book = sampleBook(1L, "Preserved Title", "9780441172719", 3);
        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(book));

        bookService.softDeleteBook(1L);

        assertThat(book.getDeletedAt()).isNotNull();
        assertThat(book.getTitle()).isEqualTo("Preserved Title");
        verify(bookRepository).save(book);
    }

    @Test
    void softDeleteThrowsNotFoundForMissingOrDeletedBook() {
        when(bookRepository.findByIdAndDeletedAtIsNull(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> bookService.softDeleteBook(99L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void quickUpdateBookTriggersRestockNotificationOnlyOnZeroToPositive() {
        Book outOfStock = sampleBook(1L, "Hyperion", "9780553283686", 0);
        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(outOfStock));
        when(bookRepository.save(outOfStock)).thenReturn(outOfStock);

        BookDetailDto restocked = bookService.quickUpdateBook(1L, new QuickUpdateBookRequest(new BigDecimal("129.00"), 5));
        assertThat(restocked.priceMad()).isEqualByComparingTo("129.00");
        assertThat(restocked.stockQuantity()).isEqualTo(5);
        verify(notificationService, times(1)).notifyRestockedBook(outOfStock);
        verify(realtimeEventService).publishAdminEvent(eq("stock_updated"), eq(restocked));

        // Moving 5 -> 8 should NOT trigger again
        bookService.quickUpdateBook(1L, new QuickUpdateBookRequest(null, 8));
        verify(notificationService, times(1)).notifyRestockedBook(outOfStock);
        verify(realtimeEventService).publishAdminEvent(eq("stock_updated"), eq(restocked));

        assertThatThrownBy(() -> bookService.quickUpdateBook(1L, new QuickUpdateBookRequest(null, null)))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @SuppressWarnings("unchecked")
    void bookSpecificationsEscapesLikeWildcardsUsesMultiTokenAndTrigramSimilarityAndRanks() {
        Root<Book> root = Mockito.mock(Root.class);
        Root<Book> subBook = Mockito.mock(Root.class);
        CriteriaQuery<Book> query = Mockito.mock(CriteriaQuery.class);
        Subquery<Integer> subquery = Mockito.mock(Subquery.class);
        CriteriaBuilder cb = Mockito.mock(CriteriaBuilder.class);
        Join<Book, Author> authorJoin = Mockito.mock(Join.class);
        Path<Object> path = Mockito.mock(Path.class);
        Expression<String> strExpr = Mockito.mock(Expression.class);
        Expression<Double> doubleExpr = Mockito.mock(Expression.class);
        Expression<Integer> litOne = Mockito.mock(Expression.class);
        CriteriaBuilder.Case<Integer> rankCase = Mockito.mock(CriteriaBuilder.Case.class);
        Predicate predicate = Mockito.mock(Predicate.class);
        Order order = Mockito.mock(Order.class);

        when(query.getResultType()).thenReturn(Book.class);
        when(query.subquery(Integer.class)).thenReturn(subquery);
        when(subquery.correlate(root)).thenReturn(subBook);
        when(subBook.<Book, Author>join("authors", JoinType.INNER)).thenReturn(authorJoin);
        when(subquery.select(litOne)).thenReturn(subquery);
        when(subquery.where(any(Predicate.class))).thenReturn(subquery);
        when(authorJoin.get("name")).thenReturn(path);
        when(root.get(any(String.class))).thenReturn(path);
        when(cb.literal(1)).thenReturn(litOne);
        when(cb.literal(any(String.class))).thenReturn(strExpr);
        when(cb.isNull(any())).thenReturn(predicate);
        when(cb.lower(any())).thenReturn(strExpr);
        when(cb.equal(any(Expression.class), any(Object.class))).thenReturn(predicate);
        when(cb.like(any(Expression.class), any(String.class), Mockito.eq('\\'))).thenReturn(predicate);
        when(cb.function(Mockito.eq("similarity"), Mockito.eq(Double.class), any(), any())).thenReturn(doubleExpr);
        when(cb.greaterThan(any(Expression.class), Mockito.eq(0.25d))).thenReturn(predicate);
        when(cb.exists(any(Subquery.class))).thenReturn(predicate);
        when(cb.or(any(Predicate[].class))).thenReturn(predicate);
        when(cb.or(any(Predicate.class), any(Predicate.class))).thenReturn(predicate);
        when(cb.and(any(Predicate[].class))).thenReturn(predicate);
        when(cb.<Integer>selectCase()).thenReturn(rankCase);
        when(rankCase.when(any(Expression.class), any(Integer.class))).thenReturn(rankCase);
        when(rankCase.otherwise(any(Integer.class))).thenReturn(litOne);
        when(cb.asc(any())).thenReturn(order);
        when(cb.desc(any())).thenReturn(order);

        Specification<Book> spec = BookSpecifications.filterBooks(
                "100%_\\foo bar", null, null, null, null, null, null, null, true
        );
        spec.toPredicate(root, query, cb);

        verify(cb, Mockito.atLeastOnce()).like(strExpr, "%100\\%\\_\\\\foo%", '\\');
        verify(cb, Mockito.atLeastOnce()).like(strExpr, "%bar%", '\\');
        verify(cb, Mockito.atLeastOnce()).function(Mockito.eq("similarity"), Mockito.eq(Double.class), any(), any());
        verify(query).orderBy(any(Order[].class));
        verify(query, never()).distinct(true);
    }

    @Test
    @SuppressWarnings("unchecked")
    void bookSpecificationsSupportsAuthorFilterAndParentCategoryMatching() {
        Root<Book> root = Mockito.mock(Root.class);
        Root<Book> subBook = Mockito.mock(Root.class);
        CriteriaQuery<Book> query = Mockito.mock(CriteriaQuery.class);
        Subquery<Integer> authorSubquery = Mockito.mock(Subquery.class);
        Subquery<Integer> categorySubquery = Mockito.mock(Subquery.class);
        CriteriaBuilder cb = Mockito.mock(CriteriaBuilder.class);
        Join<Book, Author> authorJoin = Mockito.mock(Join.class);
        Join<Book, Category> categoryJoin = Mockito.mock(Join.class);
        Join<Category, Category> parentJoin = Mockito.mock(Join.class);
        Path<Object> path = Mockito.mock(Path.class);
        Expression<String> strExpr = Mockito.mock(Expression.class);
        Expression<Integer> litOne = Mockito.mock(Expression.class);
        Predicate predicate = Mockito.mock(Predicate.class);

        when(query.subquery(Integer.class)).thenReturn(authorSubquery, categorySubquery);
        when(authorSubquery.correlate(root)).thenReturn(subBook);
        when(categorySubquery.correlate(root)).thenReturn(subBook);
        when(subBook.<Book, Author>join("authors", JoinType.INNER)).thenReturn(authorJoin);
        when(subBook.<Book, Category>join("categories", JoinType.INNER)).thenReturn(categoryJoin);
        when(categoryJoin.<Category, Category>join("parent", JoinType.LEFT)).thenReturn(parentJoin);
        when(authorSubquery.select(litOne)).thenReturn(authorSubquery);
        when(categorySubquery.select(litOne)).thenReturn(categorySubquery);
        when(authorSubquery.where(any(Predicate.class))).thenReturn(authorSubquery);
        when(categorySubquery.where(any(Predicate.class))).thenReturn(categorySubquery);
        when(root.get(any(String.class))).thenReturn(path);
        when(authorJoin.get("name")).thenReturn(path);
        when(categoryJoin.get("slug")).thenReturn(path);
        when(parentJoin.get("slug")).thenReturn(path);
        when(cb.literal(1)).thenReturn(litOne);
        when(cb.isNull(any())).thenReturn(predicate);
        when(cb.lower(any())).thenReturn(strExpr);
        when(cb.like(any(Expression.class), any(String.class), Mockito.eq('\\'))).thenReturn(predicate);
        when(cb.equal(any(Expression.class), any(Object.class))).thenReturn(predicate);
        when(cb.or(any(Predicate.class), any(Predicate.class))).thenReturn(predicate);
        when(cb.exists(any(Subquery.class))).thenReturn(predicate);
        when(cb.and(any(Predicate[].class))).thenReturn(predicate);

        Specification<Book> spec = BookSpecifications.filterBooks(
                null, null, null, null, "fiction", "Dan_Simmons%", null, null, null, false
        );
        spec.toPredicate(root, query, cb);

        verify(cb).like(strExpr, "%dan\\_simmons\\%%", '\\');
        verify(categoryJoin).join("parent", JoinType.LEFT);
        verify(cb, times(2)).equal(strExpr, "fiction");
        verify(cb, times(2)).exists(any(Subquery.class));
    }

    private static Book sampleBook(Long id, String title, String isbn13, int stock) {
        return Book.builder()
                .id(id)
                .title(title)
                .isbn13(isbn13)
                .language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK)
                .priceMad(new BigDecimal("149.00"))
                .stockQuantity(stock)
                .createdAt(Instant.parse("2026-12-29T12:00:00Z"))
                .updatedAt(Instant.parse("2026-12-29T12:00:00Z"))
                .build();
    }
}
