package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.FavoriteExportItem;
import com.livremoiplus.entity.Author;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.entity.Wishlist;
import com.livremoiplus.entity.WishlistId;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.UserRepository;
import com.livremoiplus.repository.WishlistRepository;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FavoritesExportTest {

    @Mock
    private WishlistRepository wishlistRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private WishlistService wishlistService;

    @Test
    void exportsCsvWithHeadersAndEscapesFormulaInjectionAndQuotes() {
        User user = User.builder().id(1L).email("amina@livremoi.ma").role(UserRole.USER).build();
        Book book = Book.builder()
                .id(12L)
                .title("=SUM(A1:A2), \"Quoted\"")
                .isbn13("9780553283686")
                .language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK)
                .priceMad(new BigDecimal("119.00"))
                .stockQuantity(4)
                .authors(new LinkedHashSet<>(Set.of(Author.builder().id(1L).name("@Dan Simmons").build())))
                .build();

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(wishlistRepository.findAllByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(
                Wishlist.builder().id(new WishlistId(1L, 12L)).user(user).book(book).build()
        ));

        String csv = new String(wishlistService.exportFavoritesCsv("amina@livremoi.ma"), StandardCharsets.UTF_8);

        assertThat(csv).startsWith("id,title,authors,isbn,priceMad,bookUrl\n");
        assertThat(csv).contains("12,\"'=SUM(A1:A2), \"\"Quoted\"\"\",'@Dan Simmons,9780553283686,119.00,/books/12\n");
        assertThat(WishlistService.escapeCsv("+cmd")).isEqualTo("'+cmd");
        assertThat(WishlistService.escapeCsv("-cmd")).isEqualTo("'-cmd");
        assertThat(WishlistService.escapeCsv("line1\nline2")).isEqualTo("\"line1\nline2\"");
    }

    @Test
    void exportsJsonItemsWithIsbnAndBookUrlAndSkipsDeletedBooks() {
        User user = User.builder().id(1L).email("amina@livremoi.ma").role(UserRole.USER).build();
        Book active = Book.builder()
                .id(12L)
                .title("Hyperion")
                .isbn10("0553283685")
                .language(BookLanguage.EN)
                .format(BookFormat.PAPERBACK)
                .priceMad(new BigDecimal("119.00"))
                .stockQuantity(4)
                .authors(new LinkedHashSet<>(Set.of(Author.builder().id(1L).name("Dan Simmons").build())))
                .build();

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(wishlistRepository.findAllByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(
                Wishlist.builder().id(new WishlistId(1L, 12L)).user(user).book(active).build()
        ));

        List<FavoriteExportItem> items = wishlistService.getFavoriteExportItems("amina@livremoi.ma");
        assertThat(items).containsExactly(
                new FavoriteExportItem(12L, "Hyperion", "Dan Simmons", "0553283685",
                        new BigDecimal("119.00"), "/books/12")
        );
    }

    @Test
    void exportsPdfWithValidHeaderAndFooter() {
        User user = User.builder().id(1L).email("amina@livremoi.ma").role(UserRole.USER).build();
        Book active = Book.builder()
                .id(12L)
                .title("L'Étranger")
                .isbn13("9782070360024")
                .language(BookLanguage.FR)
                .format(BookFormat.POCKET)
                .priceMad(new BigDecimal("65.00"))
                .stockQuantity(4)
                .authors(new LinkedHashSet<>(Set.of(Author.builder().id(1L).name("Albert Camus").build())))
                .build();

        when(userRepository.findByEmailIgnoreCase("amina@livremoi.ma")).thenReturn(Optional.of(user));
        when(wishlistRepository.findAllByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(
                Wishlist.builder().id(new WishlistId(1L, 12L)).user(user).book(active).build()
        ));

        byte[] pdf = wishlistService.exportFavoritesPdf("amina@livremoi.ma");
        String content = new String(pdf, StandardCharsets.ISO_8859_1);
        assertThat(content).startsWith("%PDF-1.4\n").endsWith("%%EOF\n");
        assertThat(content).contains("Albert Camus");
    }

    @Test
    void validatesExportFormatAndRejectsJsonAndUnknownFormat() {
        assertThat(WishlistService.validateExportFormat(null)).isEqualTo("csv");
        assertThat(WishlistService.validateExportFormat("CSV")).isEqualTo("csv");
        assertThat(WishlistService.validateExportFormat(" pdf ")).isEqualTo("pdf");

        assertThatThrownBy(() -> WishlistService.validateExportFormat("json"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("csv, pdf");
        assertThatThrownBy(() -> WishlistService.validateExportFormat("xml"))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("csv, pdf");
    }
}
