package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.BookDetailDto;
import com.livremoiplus.dto.BookSummaryDto;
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
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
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

@ExtendWith(MockitoExtension.class)
class BookServiceTest {

    @Mock
    private BookRepository bookRepository;

    @Mock
    private AuthorRepository authorRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @InjectMocks
    private BookService bookService;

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

        ArgumentCaptor<Pageable> pageableCaptor = ArgumentCaptor.forClass(Pageable.class);
        verify(bookRepository).findAll(any(Specification.class), pageableCaptor.capture());
        Pageable captured = pageableCaptor.getValue();
        assertThat(captured.getPageNumber()).isZero();
        assertThat(captured.getPageSize()).isEqualTo(100);
        assertThat(captured.getSort().getOrderFor("priceMad")).isNotNull();
        assertThat(captured.getSort().getOrderFor("priceMad").getDirection()).isEqualTo(Sort.Direction.ASC);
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
    @SuppressWarnings("unchecked")
    void bookSpecificationsEscapesLikeWildcardsWithBackslash() {
        Root<Book> root = Mockito.mock(Root.class);
        CriteriaQuery<?> query = Mockito.mock(CriteriaQuery.class);
        CriteriaBuilder cb = Mockito.mock(CriteriaBuilder.class);
        Join<Object, Object> authorJoin = Mockito.mock(Join.class);
        Path<Object> path = Mockito.mock(Path.class);
        Expression<String> expr = Mockito.mock(Expression.class);
        Predicate predicate = Mockito.mock(Predicate.class);

        when(root.get(any(String.class))).thenReturn(path);
        when(root.join("authors", JoinType.LEFT)).thenReturn(authorJoin);
        when(authorJoin.get("name")).thenReturn(path);
        when(cb.isNull(any())).thenReturn(predicate);
        when(cb.lower(any())).thenReturn(expr);
        when(cb.upper(any())).thenReturn(expr);
        when(cb.like(any(Expression.class), any(String.class), Mockito.eq('\\'))).thenReturn(predicate);
        when(cb.or(any(Predicate[].class))).thenReturn(predicate);
        when(cb.and(any(Predicate[].class))).thenReturn(predicate);

        Specification<Book> spec = BookSpecifications.filterBooks(
                "100%_\\foo", null, null, null, null, null, null, null
        );
        spec.toPredicate(root, query, cb);

        verify(cb, Mockito.times(2)).like(expr, "%100\\%\\_\\\\foo%", '\\');
        verify(cb, Mockito.times(2)).like(expr, "%100\\%\\_\\\\FOO%", '\\');
        verify(query).distinct(true);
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
