package com.livremoiplus.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.BookImportResponse;
import com.livremoiplus.dto.ImportBookByIsbnRequest;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.Category;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.repository.BookRepository;
import com.livremoiplus.repository.CategoryRepository;
import com.livremoiplus.repository.UserRepository;
import com.livremoiplus.service.BookImportService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

@ExtendWith(MockitoExtension.class)
class DataSeederTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private BookImportService bookImportService;

    @Mock
    private TransactionTemplate transactionTemplate;

    private PasswordEncoder passwordEncoder;
    private DataSeeder seeder;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        seeder = new DataSeeder(
                userRepository, passwordEncoder, bookRepository, categoryRepository, bookImportService, transactionTemplate
        );
    }

    @Test
    void seedsAdminWhenMissingAndSkipsPasswordOverwriteWhenExisting() {
        ReflectionTestUtils.setField(seeder, "adminEmail", " Admin@LivreMoi.ma ");
        ReflectionTestUtils.setField(seeder, "adminPassword", "SeedPass123!");
        ReflectionTestUtils.setField(seeder, "adminName", "Super Admin");
        ReflectionTestUtils.setField(seeder, "booksEnabled", false);

        when(userRepository.findByEmailIgnoreCase("admin@livremoi.ma")).thenReturn(Optional.empty());

        seeder.run(null);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertThat(captor.getValue().getEmail()).isEqualTo("admin@livremoi.ma");
        assertThat(captor.getValue().getRole()).isEqualTo(UserRole.ADMIN);
        assertThat(passwordEncoder.matches("SeedPass123!", captor.getValue().getPasswordHash())).isTrue();

        User existingAdmin = User.builder()
                .id(1L).email("admin@livremoi.ma").passwordHash("original-hash").role(UserRole.ADMIN).build();
        when(userRepository.findByEmailIgnoreCase("admin@livremoi.ma")).thenReturn(Optional.of(existingAdmin));

        seeder.run(null);

        verify(userRepository, times(1)).save(any());
        assertThat(existingAdmin.getPasswordHash()).isEqualTo("original-hash");
    }

    @Test
    void skipsAdminWhenCredentialsBlankAndSkipsBooksWhenAlreadyPopulated() {
        ReflectionTestUtils.setField(seeder, "adminEmail", "");
        ReflectionTestUtils.setField(seeder, "adminPassword", "");
        ReflectionTestUtils.setField(seeder, "booksEnabled", true);
        when(bookRepository.count()).thenReturn(3L);

        seeder.run(null);

        verify(userRepository, never()).save(any());
        verify(bookImportService, never()).importBookByIsbn(any(), any());
    }

    @Test
    void seedsStarterBooksAndContinuesWhenOneUpstreamImportFails() {
        ReflectionTestUtils.setField(seeder, "adminEmail", "");
        ReflectionTestUtils.setField(seeder, "adminPassword", "");
        ReflectionTestUtils.setField(seeder, "booksEnabled", true);

        when(bookRepository.count()).thenReturn(0L);
        doAnswer(inv -> {
            Consumer<TransactionStatus> action = inv.getArgument(0);
            action.accept(null);
            return null;
        }).when(transactionTemplate).executeWithoutResult(any());

        BookImportResponse imported = new BookImportResponse(
                10L, null, "9780441172719", "Dune", null, BookLanguage.EN, BookFormat.PAPERBACK,
                896, "Ace", 1990, new BigDecimal("149.00"), 12, null, null, null,
                List.of(), List.of(), "OPEN_LIBRARY", Instant.now(), Instant.now()
        );
        when(bookImportService.importBookByIsbn(eq("9780441172719"), any(ImportBookByIsbnRequest.class)))
                .thenThrow(new RuntimeException("Upstream timeout"));
        when(bookImportService.importBookByIsbn(eq("9780156012195"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);
        when(bookImportService.importBookByIsbn(eq("9780451524935"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);
        when(bookImportService.importBookByIsbn(eq("9780062315007"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);
        when(bookImportService.importBookByIsbn(eq("9780735211292"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);
        when(bookImportService.importBookByIsbn(eq("9781569319017"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);
        when(bookImportService.importBookByIsbn(eq("9782070360024"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);
        when(bookImportService.importBookByIsbn(eq("9780486290300"), any(ImportBookByIsbnRequest.class)))
                .thenReturn(imported);

        Category fiction = Category.builder().id(1L).name("Literature & Fiction").slug("literature-fiction").build();
        when(categoryRepository.findBySlug(any())).thenReturn(Optional.of(fiction));
        when(bookRepository.findById(10L)).thenReturn(Optional.of(Book.builder().id(10L).title("Dune").build()));

        seeder.run(null);

        verify(bookImportService, times(8)).importBookByIsbn(any(), any());
        verify(bookRepository, times(7)).save(any(Book.class));
    }
}
