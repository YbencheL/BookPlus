package com.livremoiplus.config;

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
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true")
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements ApplicationRunner {

    private record StarterBook(
            String isbn,
            BookLanguage language,
            BookFormat format,
            BigDecimal priceMad,
            int stockQuantity,
            String categorySlug
    ) {
    }

    private static final List<StarterBook> STARTER_BOOKS = List.of(
            new StarterBook("9780441172719", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("149.00"), 12, "literature-fiction"),
            new StarterBook("9780156012195", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("85.00"), 20, "youth-jeunesse"),
            new StarterBook("9780451524935", BookLanguage.EN, BookFormat.POCKET, new BigDecimal("75.00"), 18, "literature-fiction"),
            new StarterBook("9780062315007", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("95.00"), 15, "literature-fiction"),
            new StarterBook("9780735211292", BookLanguage.EN, BookFormat.HARDCOVER, new BigDecimal("199.00"), 10, "personal-development"),
            new StarterBook("9781569319017", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("90.00"), 25, "mangas-comics"),
            new StarterBook("9782070360024", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("65.00"), 16, "literature-fiction"),
            new StarterBook("9780486290300", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("55.00"), 14, "literature-fiction")
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final BookRepository bookRepository;
    private final CategoryRepository categoryRepository;
    private final BookImportService bookImportService;
    private final TransactionTemplate transactionTemplate;

    @Value("${app.seed.books-enabled:false}")
    private boolean booksEnabled;

    @Value("${app.seed.admin-email:}")
    private String adminEmail;

    @Value("${app.seed.admin-password:}")
    private String adminPassword;

    @Value("${app.seed.admin-name:Admin}")
    private String adminName;

    @Override
    public void run(ApplicationArguments args) {
        seedAdminUser();
        if (booksEnabled) {
            seedStarterBooks();
        }
    }

    private void seedAdminUser() {
        if (adminEmail == null || adminEmail.isBlank() || adminPassword == null || adminPassword.isBlank()) {
            log.warn("Admin seed skipped: app.seed.admin-email or app.seed.admin-password is blank");
            return;
        }

        String normalizedEmail = adminEmail.trim().toLowerCase(Locale.ROOT);
        User existing = userRepository.findByEmailIgnoreCase(normalizedEmail).orElse(null);
        if (existing != null) {
            if (existing.getRole() != UserRole.ADMIN) {
                existing.setRole(UserRole.ADMIN);
                userRepository.save(existing);
                log.info("Upgraded existing seeded user {} to ADMIN", normalizedEmail);
            } else {
                log.info("Seeded admin user {} already exists; skipping", normalizedEmail);
            }
            return;
        }

        String displayName = (adminName == null || adminName.isBlank()) ? "Admin" : adminName.trim();
        userRepository.save(User.builder()
                .fullName(displayName)
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(adminPassword))
                .preferredLanguage(BookLanguage.EN)
                .role(UserRole.ADMIN)
                .build());
        log.info("Seeded ADMIN user {}", normalizedEmail);
    }

    private void seedStarterBooks() {
        if (bookRepository.count() > 0) {
            log.info("Books table already populated; skipping starter ISBN seed");
            return;
        }

        int importedCount = 0;
        for (StarterBook starter : STARTER_BOOKS) {
            try {
                BookImportResponse imported = bookImportService.importBookByIsbn(
                        starter.isbn(),
                        new ImportBookByIsbnRequest(
                                starter.priceMad(),
                                starter.stockQuantity(),
                                starter.language(),
                                starter.format()
                        )
                );
                attachCategory(imported.id(), starter.categorySlug());
                importedCount++;
            } catch (Exception ex) {
                log.warn("Failed to seed starter book ISBN {}: {}", starter.isbn(), ex.getMessage());
            }
        }
        log.info("Starter ISBN seed completed: {}/{} books imported", importedCount, STARTER_BOOKS.size());
    }

    private void attachCategory(Long bookId, String categorySlug) {
        transactionTemplate.executeWithoutResult(status -> {
            Category category = categoryRepository.findBySlug(categorySlug).orElse(null);
            if (category == null) {
                return;
            }
            Book book = bookRepository.findById(bookId).orElse(null);
            if (book == null) {
                return;
            }
            book.getCategories().add(category);
            bookRepository.save(book);
        });
    }
}
