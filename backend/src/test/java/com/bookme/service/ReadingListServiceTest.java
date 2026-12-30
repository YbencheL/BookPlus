package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.dto.CreateReadingListRequest;
import com.bookme.dto.ReadingListDto;
import com.bookme.entity.Author;
import com.bookme.entity.Book;
import com.bookme.entity.BookFormat;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.ReadingList;
import com.bookme.entity.ReadingListItem;
import com.bookme.entity.User;
import com.bookme.exception.BadRequestException;
import com.bookme.exception.DuplicateResourceException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.ReadingListItemRepository;
import com.bookme.repository.ReadingListRepository;
import com.bookme.repository.UserRepository;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ReadingListServiceTest {

    @Mock
    private ReadingListRepository readingListRepository;

    @Mock
    private ReadingListItemRepository readingListItemRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private ReadingListService readingListService;

    private final User user = User.builder().id(10L).email("reader@bookme.ma").build();

    @Test
    void getMyListsGroupsActiveBooksAndFiltersSoftDeleted() {
        ReadingList sciFi = ReadingList.builder()
                .id(1L).user(user).name("Sci-Fi Favorites").description("Space opera")
                .createdAt(Instant.parse("2026-12-20T10:00:00Z")).build();
        ReadingList empty = ReadingList.builder()
                .id(2L).user(user).name("To Read").createdAt(Instant.parse("2026-12-21T10:00:00Z")).build();

        Book activeBook = Book.builder()
                .id(100L).title("Dune").isbn13("9780441172719").language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK).priceMad(new BigDecimal("149.00")).stockQuantity(5)
                .authors(Set.of(Author.builder().id(5L).name("Frank Herbert").build())).build();
        Book deletedBook = Book.builder()
                .id(101L).title("Deleted Book").deletedAt(Instant.now()).build();

        when(userRepository.findByEmailIgnoreCase("reader@bookme.ma")).thenReturn(Optional.of(user));
        when(readingListRepository.findAllByUserIdOrderByCreatedAtDesc(10L)).thenReturn(List.of(sciFi, empty));
        when(readingListItemRepository.findAllByReadingListIdInOrderByAddedAtDesc(List.of(1L, 2L))).thenReturn(List.of(
                ReadingListItem.builder().id(1L).readingList(sciFi).book(activeBook).build(),
                ReadingListItem.builder().id(2L).readingList(sciFi).book(deletedBook).build()
        ));

        List<ReadingListDto> result = readingListService.getMyLists("Reader@BookMe.ma");

        assertThat(result).hasSize(2);
        assertThat(result.get(0).name()).isEqualTo("Sci-Fi Favorites");
        assertThat(result.get(0).bookCount()).isEqualTo(1);
        assertThat(result.get(0).books()).extracting("title").containsExactly("Dune");
        assertThat(result.get(1).bookCount()).isZero();
        assertThat(result.get(1).books()).isEmpty();
    }

    @Test
    void createListTrimsFieldsAndRejectsDuplicateNameForSameUser() {
        when(userRepository.findByEmailIgnoreCase("reader@bookme.ma")).thenReturn(Optional.of(user));
        when(readingListRepository.existsByUserIdAndNameIgnoreCase(10L, "Summer Reads")).thenReturn(false);
        when(readingListRepository.save(any(ReadingList.class))).thenAnswer(inv -> {
            ReadingList list = inv.getArgument(0);
            list.setId(42L);
            list.setCreatedAt(Instant.parse("2026-12-29T12:00:00Z"));
            return list;
        });

        ReadingListDto created = readingListService.createList(
                "reader@bookme.ma",
                new CreateReadingListRequest("  Summer Reads  ", "   ")
        );

        assertThat(created.id()).isEqualTo(42L);
        assertThat(created.name()).isEqualTo("Summer Reads");
        assertThat(created.description()).isNull();
        assertThat(created.bookCount()).isZero();

        when(readingListRepository.existsByUserIdAndNameIgnoreCase(10L, "summer reads")).thenReturn(true);
        assertThatThrownBy(() -> readingListService.createList(
                "reader@bookme.ma",
                new CreateReadingListRequest("summer reads", "Duplicate")
        )).isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("already exists");
    }

    @Test
    void enforcesOwnershipOnDeleteAddRemoveAndMissingBook() {
        ReadingList list = ReadingList.builder().id(7L).user(user).name("Favorites").build();
        Book book = Book.builder()
                .id(55L).title("Hyperion").isbn13("9780553283686").language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK).priceMad(new BigDecimal("119.00")).stockQuantity(3).build();

        when(userRepository.findByEmailIgnoreCase("reader@bookme.ma")).thenReturn(Optional.of(user));
        when(readingListRepository.findByIdAndUserId(99L, 10L)).thenReturn(Optional.empty());
        when(readingListRepository.findByIdAndUserId(7L, 10L)).thenReturn(Optional.of(list));

        assertThatThrownBy(() -> readingListService.deleteList("reader@bookme.ma", 99L))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> readingListService.removeBookFromList("reader@bookme.ma", 99L, 55L))
                .isInstanceOf(ResourceNotFoundException.class);

        when(bookRepository.findByIdAndDeletedAtIsNull(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> readingListService.addBookToList("reader@bookme.ma", 7L, 999L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("Book not found");

        when(bookRepository.findByIdAndDeletedAtIsNull(55L)).thenReturn(Optional.of(book));
        when(readingListItemRepository.existsByReadingListIdAndBookId(7L, 55L)).thenReturn(false, true);

        ReadingListService.AddBookResult first = readingListService.addBookToList("reader@bookme.ma", 7L, 55L);
        ReadingListService.AddBookResult second = readingListService.addBookToList("reader@bookme.ma", 7L, 55L);

        assertThat(first.created()).isTrue();
        assertThat(first.book().title()).isEqualTo("Hyperion");
        assertThat(second.created()).isFalse();
        verify(readingListItemRepository).save(any(ReadingListItem.class));

        readingListService.removeBookFromList("reader@bookme.ma", 7L, 55L);
        verify(readingListItemRepository).deleteByReadingListIdAndBookId(7L, 55L);

        readingListService.deleteList("reader@bookme.ma", 7L);
        verify(readingListRepository).delete(list);
    }

    @Test
    void exportsCsvAndPdfAndRejectsInvalidFormat() {
        ReadingList list = ReadingList.builder().id(3L).user(user).name("Été 2026 Picks!").build();
        Book book = Book.builder()
                .id(12L).title("L'Étranger").isbn13("9782070360024").language(BookLanguage.FR)
                .format(BookFormat.POCKET).priceMad(new BigDecimal("65.00")).stockQuantity(10)
                .authors(Set.of(Author.builder().id(8L).name("Albert Camus").build())).build();

        assertThatThrownBy(() -> readingListService.exportList("reader@bookme.ma", 3L, "xlsx"))
                .isInstanceOf(BadRequestException.class);
        verify(readingListRepository, never()).findByIdAndUserId(any(), any());

        when(userRepository.findByEmailIgnoreCase("reader@bookme.ma")).thenReturn(Optional.of(user));
        when(readingListRepository.findByIdAndUserId(3L, 10L)).thenReturn(Optional.of(list));
        when(readingListItemRepository.findAllByReadingListIdOrderByAddedAtDesc(3L)).thenReturn(List.of(
                ReadingListItem.builder().id(1L).readingList(list).book(book).build()
        ));

        ReadingListService.ReadingListExport csvExport = readingListService.exportList("reader@bookme.ma", 3L, "csv");
        assertThat(csvExport.filename()).isEqualTo("bookme-ete-2026-picks.csv");
        assertThat(new String(csvExport.content(), StandardCharsets.UTF_8))
                .contains("id,title,authors,isbn,priceMad,bookUrl")
                .contains("12,L'Étranger,Albert Camus,9782070360024,65.00,/books/12");

        ReadingListService.ReadingListExport pdfExport = readingListService.exportList("reader@bookme.ma", 3L, "pdf");
        assertThat(pdfExport.filename()).isEqualTo("bookme-ete-2026-picks.pdf");
        String pdfText = new String(pdfExport.content(), StandardCharsets.ISO_8859_1);
        assertThat(pdfText)
                .startsWith("%PDF-1.4\n")
                .contains("\\311t\\351 2026 Picks!")
                .contains("L'\\311tranger")
                .contains("%%EOF\n");
    }
}
