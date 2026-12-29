package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.client.ExternalLibraryClient;
import com.livremoiplus.dto.BookImportResponse;
import com.livremoiplus.dto.ExternalBookData;
import com.livremoiplus.dto.ImportBookByIsbnRequest;
import com.livremoiplus.entity.Author;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookImageType;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.exception.DuplicateResourceException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.AuthorRepository;
import com.livremoiplus.repository.BookRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

@ExtendWith(MockitoExtension.class)
class BookImportServiceTest {

    @Mock
    private BookRepository bookRepository;

    @Mock
    private AuthorRepository authorRepository;

    @Mock
    private ExternalLibraryClient externalLibraryClient;

    @Mock
    private TransactionTemplate transactionTemplate;

    @InjectMocks
    private BookImportService bookImportService;

    private final ImportBookByIsbnRequest request = new ImportBookByIsbnRequest(
            new BigDecimal("149.00"),
            12,
            BookLanguage.EN,
            BookFormat.PAPERBACK
    );

    private void stubTransactionTemplate() {
        when(transactionTemplate.execute(any())).thenAnswer(inv -> {
            TransactionCallback<BookImportResponse> callback = inv.getArgument(0);
            return callback.doInTransaction(null);
        });
    }

    @Test
    void importsBookSavesAuthorsAndFrontCoverImage() {
        ExternalBookData metadata = new ExternalBookData(
                "Dune",
                List.of("Frank Herbert"),
                "Ace Books",
                1990,
                896,
                "Desert planet epic.",
                "0441172717",
                "9780441172719",
                "https://covers.openlibrary.org/b/id/1-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY
        );

        stubTransactionTemplate();
        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(false);
        when(bookRepository.existsByIsbn10("0441172717")).thenReturn(false);
        when(externalLibraryClient.fetchBookByIsbn("9780441172719")).thenReturn(Optional.of(metadata));
        when(authorRepository.findFirstByNameIgnoreCase("Frank Herbert")).thenReturn(Optional.empty());
        when(authorRepository.save(any(Author.class))).thenAnswer(inv -> {
            Author a = inv.getArgument(0);
            a.setId(7L);
            return a;
        });
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> {
            Book b = inv.getArgument(0);
            b.setId(42L);
            b.setCreatedAt(Instant.parse("2026-12-29T11:45:00Z"));
            b.setUpdatedAt(Instant.parse("2026-12-29T11:45:00Z"));
            b.getImages().getFirst().setId(101L);
            return b;
        });

        BookImportResponse response = bookImportService.importBookByIsbn("978-0-441-17271-9", request);

        assertThat(response.id()).isEqualTo(42L);
        assertThat(response.isbn13()).isEqualTo("9780441172719");
        assertThat(response.isbn10()).isEqualTo("0441172717");
        assertThat(response.title()).isEqualTo("Dune");
        assertThat(response.priceMad()).isEqualByComparingTo("149.00");
        assertThat(response.stockQuantity()).isEqualTo(12);
        assertThat(response.language()).isEqualTo(BookLanguage.EN);
        assertThat(response.format()).isEqualTo(BookFormat.PAPERBACK);
        assertThat(response.metadataSource()).isEqualTo(ExternalLibraryClient.SOURCE_OPEN_LIBRARY);
        assertThat(response.authors()).hasSize(1);
        assertThat(response.authors().getFirst().name()).isEqualTo("Frank Herbert");
        assertThat(response.images()).hasSize(1);
        assertThat(response.images().getFirst().imageType()).isEqualTo(BookImageType.FRONT);
        assertThat(response.images().getFirst().displayOrder()).isZero();
    }

    @Test
    void throwsDuplicateBeforeCallingExternalApi() {
        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(true);

        assertThatThrownBy(() -> bookImportService.importBookByIsbn("978-0-441-17271-9", request))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("9780441172719");

        verify(externalLibraryClient, never()).fetchBookByIsbn(any());
        verify(bookRepository, never()).save(any());
    }

    @Test
    void throwsDuplicateWhenAlternateIsbnFromExternalApiAlreadyExists() {
        ExternalBookData metadata = new ExternalBookData(
                "Dune",
                List.of("Frank Herbert"),
                "Ace Books",
                1990,
                896,
                null,
                "0441172717",
                "9780441172719",
                null,
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY
        );

        stubTransactionTemplate();
        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(false);
        when(externalLibraryClient.fetchBookByIsbn("9780441172719")).thenReturn(Optional.of(metadata));
        when(bookRepository.existsByIsbn10("0441172717")).thenReturn(true);

        assertThatThrownBy(() -> bookImportService.importBookByIsbn("9780441172719", request))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("0441172717");

        verify(bookRepository, never()).save(any());
    }

    @Test
    void throwsNotFoundWhenExternalApiReturnsEmpty() {
        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(false);
        when(externalLibraryClient.fetchBookByIsbn("9780441172719")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> bookImportService.importBookByIsbn("9780441172719", request))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("9780441172719");

        verify(bookRepository, never()).save(any());
    }

    @Test
    void reusesExistingAuthorAndDeduplicatesCaseInsensitively() {
        Author existing = Author.builder().id(5L).name("Frank Herbert").build();
        ExternalBookData metadata = new ExternalBookData(
                "Dune",
                List.of("Frank Herbert", "  frank herbert "),
                null,
                null,
                null,
                null,
                null,
                "9780441172719",
                null,
                ExternalLibraryClient.SOURCE_GOOGLE_BOOKS
        );

        stubTransactionTemplate();
        when(bookRepository.existsByIsbn13("9780441172719")).thenReturn(false);
        when(externalLibraryClient.fetchBookByIsbn("9780441172719")).thenReturn(Optional.of(metadata));
        when(authorRepository.findFirstByNameIgnoreCase("Frank Herbert")).thenReturn(Optional.of(existing));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        bookImportService.importBookByIsbn("9780441172719", request);

        verify(authorRepository, never()).save(any());
        ArgumentCaptor<Book> bookCaptor = ArgumentCaptor.forClass(Book.class);
        verify(bookRepository).save(bookCaptor.capture());
        assertThat(bookCaptor.getValue().getAuthors()).containsExactly(existing);
        assertThat(bookCaptor.getValue().getImages()).isEmpty();
    }
}
