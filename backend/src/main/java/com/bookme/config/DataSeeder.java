package com.bookme.config;

import com.bookme.client.ExternalLibraryClient;
import com.bookme.dto.BookImportResponse;
import com.bookme.dto.ExternalBookData;
import com.bookme.dto.ImportBookByIsbnRequest;
import com.bookme.entity.Author;
import com.bookme.entity.Book;
import com.bookme.entity.BookFormat;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.Category;
import com.bookme.entity.User;
import com.bookme.entity.UserRole;
import com.bookme.repository.AuthorRepository;
import com.bookme.repository.BookRepository;
import com.bookme.repository.CategoryRepository;
import com.bookme.repository.UserRepository;
import com.bookme.service.BookImportService;
import com.bookme.service.BookService;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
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

    static final int BULK_SEED_SKIP_THRESHOLD = 500;
    static final int SUBJECT_SEARCH_LIMIT = 100;
    static final int FLAGSHIP_SEARCH_LIMIT = 20;
    static final int LANGUAGE_SEED_MIN_COUNT = 5;
    static final int LANGUAGE_SEED_LIMIT = 25;
    static final int SUBCATEGORY_SEED_LIMIT = 20;
    static final int MOROCCAN_SEED_MIN_COUNT = 10;
    static final int MOROCCAN_SEARCH_LIMIT = 10;
    static final int ARABIC_AUTHOR_MIN_COUNT = 15;
    static final int ARABIC_AUTHOR_SEARCH_LIMIT = 15;

    record StarterBook(
            String label,
            String isbn,
            BookLanguage language,
            BookFormat format,
            BigDecimal priceMad,
            int stockQuantity,
            String categorySlug
    ) {
    }

    record SubjectSeed(String subject, String categorySlug) {
    }

    static final List<StarterBook> FLAGSHIP_BOOKS = List.of(
            // Hyperion Cantos (Dan Simmons) — multiple editions
            new StarterBook("Hyperion (Paperback)", "9780553283686", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("119.00"), 14, "science-fiction"),
            new StarterBook("Hyperion (Hardcover)", "9780385249492", BookLanguage.EN, BookFormat.HARDCOVER, new BigDecimal("219.00"), 6, "science-fiction"),
            new StarterBook("The Fall of Hyperion", "9780553288209", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("125.00"), 11, "science-fiction"),
            new StarterBook("Endymion", "9780553572940", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("129.00"), 9, "science-fiction"),
            new StarterBook("The Rise of Endymion", "9780553572988", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("135.00"), 8, "science-fiction"),
            // Cormac McCarthy — multiple editions of The Road
            new StarterBook("The Road (Paperback)", "9780307387899", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("109.00"), 16, "literature-fiction"),
            new StarterBook("The Road (Hardcover)", "9780307265432", BookLanguage.EN, BookFormat.HARDCOVER, new BigDecimal("195.00"), 7, "literature-fiction"),
            new StarterBook("Blood Meridian", "9780679728757", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("119.00"), 10, "literature-fiction"),
            // Sci-Fi & Classics
            new StarterBook("The Count of Monte Cristo (Penguin Classics)", "9780140449266", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("139.00"), 15, "classics"),
            new StarterBook("The Count of Monte Cristo (Modern Library)", "9780307475930", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("159.00"), 10, "classics"),
            new StarterBook("Le Comte de Monte-Cristo", "9782253098003", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("89.00"), 18, "classics"),
            new StarterBook("Dune", "9780441172719", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("149.00"), 12, "science-fiction"),
            new StarterBook("Dune Messiah", "9780593098233", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("115.00"), 10, "science-fiction"),
            new StarterBook("Neuromancer", "9780441569595", BookLanguage.EN, BookFormat.POCKET, new BigDecimal("95.00"), 14, "science-fiction"),
            new StarterBook("Foundation", "9780553293357", BookLanguage.EN, BookFormat.POCKET, new BigDecimal("89.00"), 15, "science-fiction"),
            new StarterBook("The Little Prince", "9780156012195", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("85.00"), 20, "youth-jeunesse"),
            new StarterBook("Le Petit Prince", "9782070612758", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("69.00"), 22, "youth-jeunesse"),
            new StarterBook("1984", "9780451524935", BookLanguage.EN, BookFormat.POCKET, new BigDecimal("75.00"), 18, "dystopian"),
            new StarterBook("Brave New World", "9780060850524", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("89.00"), 14, "dystopian"),
            new StarterBook("Fahrenheit 451", "9781451673319", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("92.00"), 16, "dystopian"),
            new StarterBook("The Alchemist", "9780062315007", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("95.00"), 15, "literature-fiction"),
            new StarterBook("L'Étranger", "9782070360024", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("65.00"), 16, "classics"),
            new StarterBook("The Stranger", "9780679720201", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("85.00"), 12, "classics"),
            new StarterBook("The Metamorphosis", "9780486290300", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("55.00"), 14, "classics"),
            new StarterBook("The Great Gatsby", "9780743273565", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("79.00"), 17, "classics"),
            new StarterBook("Crime and Punishment", "9780140449136", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("115.00"), 11, "classics"),
            // Personal Development, Philosophy, History, Tech & Manga
            new StarterBook("Atomic Habits", "9780735211292", BookLanguage.EN, BookFormat.HARDCOVER, new BigDecimal("199.00"), 10, "personal-development"),
            new StarterBook("Meditations", "9780812968255", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("89.00"), 15, "philosophy"),
            new StarterBook("Sapiens", "9780062316097", BookLanguage.EN, BookFormat.HARDCOVER, new BigDecimal("215.00"), 11, "history"),
            new StarterBook("Thinking, Fast and Slow", "9780374533557", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("145.00"), 12, "psychology"),
            new StarterBook("Clean Code", "9780132350884", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("349.00"), 8, "science-technology"),
            new StarterBook("Designing Data-Intensive Applications", "9781449373320", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("399.00"), 6, "science-technology"),
            new StarterBook("One Piece Vol. 1", "9781569319017", BookLanguage.EN, BookFormat.PAPERBACK, new BigDecimal("90.00"), 25, "mangas-comics"),
            // French flagships
            new StarterBook("Les Misérables", "9782253096337", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("99.00"), 14, "classics"),
            new StarterBook("Candide", "9782253006336", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("49.00"), 20, "philosophy"),
            new StarterBook("Vingt mille lieues sous les mers", "9782253006329", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("79.00"), 15, "science-fiction"),
            new StarterBook("Germinal", "9782253004226", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("75.00"), 14, "classics"),
            new StarterBook("Madame Bovary", "9782070413119", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("72.00"), 13, "classics"),
            new StarterBook("Dune (FR)", "9782266320481", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("129.00"), 11, "science-fiction"),
            new StarterBook("1984 (FR)", "9782070368228", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("82.00"), 16, "dystopian"),
            new StarterBook("La Peste", "9782070360420", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("68.00"), 15, "literature-fiction"),
            new StarterBook("Voyage au centre de la Terre", "9782253012542", BookLanguage.FR, BookFormat.POCKET, new BigDecimal("75.00"), 12, "science-fiction")
    );

    static final List<SubjectSeed> FLAGSHIP_SEARCHES = List.of(
            new SubjectSeed("title:hyperion author:simmons", "science-fiction"),
            new SubjectSeed("title:the road author:mccarthy", "literature-fiction"),
            new SubjectSeed("title:count of monte cristo author:dumas", "classics")
    );

    static final List<SubjectSeed> SUBJECT_SEEDS = List.of(
            new SubjectSeed("science_fiction", "science-fiction"),
            new SubjectSeed("dystopian", "dystopian"),
            new SubjectSeed("classics", "classics"),
            new SubjectSeed("philosophy", "philosophy"),
            new SubjectSeed("literary_fiction", "literature-fiction"),
            new SubjectSeed("technology", "science-technology"),
            new SubjectSeed("fantasy", "fantasy"),
            new SubjectSeed("psychology", "psychology"),
            new SubjectSeed("history", "history"),
            new SubjectSeed("manga", "mangas-comics"),
            new SubjectSeed("mystery", "mystery-thriller"),
            new SubjectSeed("biography", "biography-memoir"),
            new SubjectSeed("business", "business-investing"),
            new SubjectSeed("programming", "science-technology")
    );

    static final List<SubjectSeed> FRENCH_SUBJECT_SEEDS = List.of(
            new SubjectSeed("roman", "literature-fiction"),
            new SubjectSeed("classics", "classics"),
            new SubjectSeed("philosophy", "philosophy"),
            new SubjectSeed("science_fiction", "science-fiction"),
            new SubjectSeed("history", "history"),
            new SubjectSeed("children", "youth-jeunesse"),
            new SubjectSeed("bande_dessinee", "mangas-comics"),
            new SubjectSeed("mystery", "mystery-thriller"),
            new SubjectSeed("fantasy", "fantasy"),
            new SubjectSeed("psychology", "psychology")
    );

    static final List<SubjectSeed> ARABIC_SUBJECT_SEEDS = List.of(
            new SubjectSeed("literature", "literature-fiction"),
            new SubjectSeed("classics", "classics"),
            new SubjectSeed("history", "history"),
            new SubjectSeed("philosophy", "philosophy"),
            new SubjectSeed("children", "youth-jeunesse"),
            new SubjectSeed("self-help", "personal-development")
    );

    static final List<SubjectSeed> MOROCCAN_SEARCHES = List.of(
            new SubjectSeed("title:the sacred night author:ben jelloun", "literature-fiction"),
            new SubjectSeed("title:la nuit sacree author:ben jelloun", "literature-fiction"),
            new SubjectSeed("title:the sand child author:ben jelloun", "literature-fiction"),
            new SubjectSeed("title:for bread alone author:choukri", "biography-memoir"),
            new SubjectSeed("title:le pain nu author:choukri", "biography-memoir"),
            new SubjectSeed("title:horses of god author:binebine", "literature-fiction"),
            new SubjectSeed("title:etoiles de sidi moumen author:binebine", "literature-fiction"),
            new SubjectSeed("title:le passe simple author:chraibi", "classics"),
            new SubjectSeed("title:chanson douce author:slimani", "literature-fiction"),
            new SubjectSeed("title:dreams of trespass author:mernissi", "biography-memoir"),
            new SubjectSeed("title:leo africanus author:maalouf", "classics")
    );

    static final List<SubjectSeed> ARABIC_AUTHOR_SEARCHES = List.of(
            new SubjectSeed("author:Naguib Mahfouz", "classics"),
            new SubjectSeed("author:نجيب محفوظ", "classics"),
            new SubjectSeed("author:غسان كنفاني", "literature-fiction"),
            new SubjectSeed("author:توفيق الحكيم", "classics"),
            new SubjectSeed("author:جبران خليل جبران", "philosophy"),
            new SubjectSeed("author:محمود درويش", "literature-fiction"),
            new SubjectSeed("author:رضوى عاشور", "historical-fiction"),
            new SubjectSeed("author:أمين معلوف", "historical-fiction")
    );

    static final List<SubjectSeed> MISSING_SUBCATEGORY_SEEDS = List.of(
            new SubjectSeed("mystery", "mystery-thriller"),
            new SubjectSeed("romance", "romance"),
            new SubjectSeed("historical_fiction", "historical-fiction"),
            new SubjectSeed("biography", "biography-memoir"),
            new SubjectSeed("business", "business-investing"),
            new SubjectSeed("self-help", "personal-development"),
            new SubjectSeed("politics", "politics-society"),
            new SubjectSeed("art", "arts-photography"),
            new SubjectSeed("children", "youth-jeunesse"),
            new SubjectSeed("middle_grade", "middle-grade"),
            new SubjectSeed("picture_books", "picture-books"),
            new SubjectSeed("young_adult", "young-adult"),
            new SubjectSeed("shonen", "shonen"),
            new SubjectSeed("seinen", "seinen"),
            new SubjectSeed("graphic_novels", "graphic-novels"),
            new SubjectSeed("education", "schooling-pedagogy"),
            new SubjectSeed("stationery", "stationery"),
            new SubjectSeed("magazines", "magazines")
    );

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final BookRepository bookRepository;
    private final AuthorRepository authorRepository;
    private final CategoryRepository categoryRepository;
    private final BookImportService bookImportService;
    private final ExternalLibraryClient externalLibraryClient;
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
        cleanupJunkBooks();
        if (booksEnabled) {
            seedCatalog();
        }
    }

    int cleanupJunkBooks() {
        try {
            Integer cleaned = transactionTemplate.execute(status -> bookRepository.softDeleteJunkBooks(
                    ExternalLibraryClient.SPAM_TITLE_POSTGRES_REGEX,
                    ExternalLibraryClient.CJK_POSTGRES_REGEX,
                    Instant.now()
            ));
            int count = cleaned != null ? cleaned : 0;
            if (count > 0) {
                log.info("Soft-deleted {} spam, coverless, or mislabeled CJK catalog rows", count);
            }
            return count;
        } catch (Exception ex) {
            log.warn("Catalog junk cleanup skipped due to error: {}", ex.getMessage());
            return 0;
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

    private void seedCatalog() {
        int flagshipCount = seedFlagshipIsbns();
        int flagshipSearchCount = seedFlagshipSearches();

        long currentCount = bookRepository.countByDeletedAtIsNull();
        int subjectCount = 0;
        if (currentCount >= BULK_SEED_SKIP_THRESHOLD) {
            log.info("Catalog already has {} active books (>= {}); skipping bulk EN subject seed",
                    currentCount, BULK_SEED_SKIP_THRESHOLD);
        } else {
            subjectCount = seedBulkSubjects();
        }

        int frenchCount = seedLanguageSubjects(FRENCH_SUBJECT_SEEDS, BookLanguage.FR, LANGUAGE_SEED_LIMIT);
        int arabicCount = seedLanguageSubjects(ARABIC_SUBJECT_SEEDS, BookLanguage.AR, LANGUAGE_SEED_LIMIT);
        int arabicAuthorCount = seedArabicAuthorClassics();
        int moroccanCount = seedMoroccanCatalog();
        int subcategoryCount = seedMissingSubcategories();

        log.info("Catalog seed completed: {} flagships, {} flagship searches, {} EN, {} FR, {} AR ({} author classics), {} MA, {} missing-subcategory books imported",
                flagshipCount, flagshipSearchCount, subjectCount, frenchCount, arabicCount, arabicAuthorCount, moroccanCount, subcategoryCount);
    }

    int seedMoroccanCatalog() {
        long existing = bookRepository.countByLanguageAndDeletedAtIsNull(BookLanguage.MA);
        if (existing >= MOROCCAN_SEED_MIN_COUNT) {
            log.info("Moroccan (MA) catalog already has {} active books (>= {}); skipping", existing, MOROCCAN_SEED_MIN_COUNT);
            return 0;
        }
        int importedCount = 0;
        for (SubjectSeed search : MOROCCAN_SEARCHES) {
            try {
                List<ExternalBookData> docs = externalLibraryClient.searchBooks(
                        search.subject(), BookLanguage.MA, MOROCCAN_SEARCH_LIMIT
                );
                importedCount += importExternalResults(docs, search.categorySlug(), BookLanguage.MA);
            } catch (Exception ex) {
                log.warn("Moroccan search '{}' failed: {}", search.subject(), ex.getMessage());
            }
        }
        return importedCount;
    }

    int seedArabicAuthorClassics() {
        long existing = bookRepository.countByLanguageAndDeletedAtIsNull(BookLanguage.AR);
        if (existing >= ARABIC_AUTHOR_MIN_COUNT) {
            log.info("Arabic (AR) catalog already has {} active books (>= {}); skipping author classics seed",
                    existing, ARABIC_AUTHOR_MIN_COUNT);
            return 0;
        }
        int importedCount = 0;
        for (SubjectSeed search : ARABIC_AUTHOR_SEARCHES) {
            try {
                List<ExternalBookData> docs = externalLibraryClient.searchBooks(
                        search.subject(), BookLanguage.AR, ARABIC_AUTHOR_SEARCH_LIMIT
                );
                importedCount += importExternalResults(docs, search.categorySlug(), BookLanguage.AR);
            } catch (Exception ex) {
                log.warn("Arabic author search '{}' failed: {}", search.subject(), ex.getMessage());
            }
        }
        return importedCount;
    }

    private int seedFlagshipIsbns() {
        int importedCount = 0;
        for (StarterBook starter : FLAGSHIP_BOOKS) {
            if (bookRepository.existsByIsbn13(starter.isbn())) {
                continue;
            }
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
                log.warn("Failed to seed flagship book {} (ISBN {}): {}",
                        starter.label(), starter.isbn(), ex.getMessage());
            }
        }
        return importedCount;
    }

    private int seedFlagshipSearches() {
        int importedCount = 0;
        for (SubjectSeed search : FLAGSHIP_SEARCHES) {
            try {
                List<ExternalBookData> docs = externalLibraryClient.searchBooks(
                        search.subject(), BookLanguage.EN, FLAGSHIP_SEARCH_LIMIT
                );
                importedCount += importExternalResults(docs, search.categorySlug());
            } catch (Exception ex) {
                log.warn("Flagship Open Library search '{}' failed: {}", search.subject(), ex.getMessage());
            }
        }
        return importedCount;
    }

    private int seedBulkSubjects() {
        int importedCount = 0;
        for (SubjectSeed seed : SUBJECT_SEEDS) {
            try {
                List<ExternalBookData> docs = externalLibraryClient.searchOpenLibraryBySubject(
                        seed.subject(), BookLanguage.EN, SUBJECT_SEARCH_LIMIT
                );
                int subjectImported = importExternalResults(docs, seed.categorySlug());
                importedCount += subjectImported;
                log.info("Subject '{}' imported {} new books", seed.subject(), subjectImported);
            } catch (Exception ex) {
                log.warn("Bulk subject seed failed for '{}': {}", seed.subject(), ex.getMessage());
            }
        }
        return importedCount;
    }

    private int seedLanguageSubjects(List<SubjectSeed> seeds, BookLanguage language, int limit) {
        int importedCount = 0;
        for (SubjectSeed seed : seeds) {
            long existing = bookRepository.countActiveByCategorySlugAndLanguage(seed.categorySlug(), language);
            if (existing >= LANGUAGE_SEED_MIN_COUNT) {
                continue;
            }
            try {
                List<ExternalBookData> docs = externalLibraryClient.searchOpenLibraryBySubject(
                        seed.subject(), language, limit
                );
                int added = importExternalResults(docs, seed.categorySlug(), language);
                importedCount += added;
                log.info("{} subject '{}' ({}) imported {} new books", language, seed.subject(), seed.categorySlug(), added);
            } catch (Exception ex) {
                log.warn("{} subject seed failed for '{}' ({}): {}",
                        language, seed.subject(), seed.categorySlug(), ex.getMessage());
            }
        }
        return importedCount;
    }

    private int seedMissingSubcategories() {
        int importedCount = 0;
        for (SubjectSeed seed : MISSING_SUBCATEGORY_SEEDS) {
            long existing = bookRepository.countActiveByCategorySlug(seed.categorySlug());
            if (existing >= LANGUAGE_SEED_MIN_COUNT) {
                continue;
            }
            try {
                List<ExternalBookData> docs = externalLibraryClient.searchOpenLibraryBySubject(
                        seed.subject(), BookLanguage.EN, SUBCATEGORY_SEED_LIMIT
                );
                int added = importExternalResults(docs, seed.categorySlug(), BookLanguage.EN);
                importedCount += added;
                if (added > 0) {
                    log.info("Subcategory '{}' filled with {} new books", seed.categorySlug(), added);
                }
            } catch (Exception ex) {
                log.warn("Subcategory seed failed for '{}' ({}): {}",
                        seed.subject(), seed.categorySlug(), ex.getMessage());
            }
        }
        return importedCount;
    }

    int importExternalResults(List<ExternalBookData> docs, String categorySlug) {
        return importExternalResults(docs, categorySlug, BookLanguage.EN);
    }

    int importExternalResults(List<ExternalBookData> docs, String categorySlug, BookLanguage language) {
        int imported = 0;
        for (ExternalBookData doc : docs) {
            try {
                if (saveExternalBookIfNew(doc, categorySlug, language)) {
                    imported++;
                }
            } catch (Exception ex) {
                log.warn("Skipping external book '{}' ({}): {}",
                        doc.title(), doc.openLibraryKey(), ex.getMessage());
            }
        }
        return imported;
    }

    private boolean saveExternalBookIfNew(ExternalBookData data, String categorySlug, BookLanguage language) {
        if (!ExternalLibraryClient.isCleanBookData(data, language)) {
            return false;
        }
        String isbn13 = normalizeBlank(data.isbn13());
        String isbn10 = normalizeBlank(data.isbn10());
        String openLibraryKey = truncate(normalizeBlank(data.openLibraryKey()), 100);

        if (isDuplicate(isbn13, isbn10, openLibraryKey)) {
            return false;
        }

        Boolean saved = transactionTemplate.execute(status -> {
            if (isDuplicate(isbn13, isbn10, openLibraryKey)) {
                return Boolean.FALSE;
            }

            Book book = BookService.buildBookFromExternalData(data, language, resolveAuthors(data.authors()));

            Category category = categoryRepository.findBySlug(categorySlug).orElse(null);
            if (category != null) {
                book.getCategories().add(category);
            }

            bookRepository.save(book);
            return Boolean.TRUE;
        });

        return Boolean.TRUE.equals(saved);
    }

    private boolean isDuplicate(String isbn13, String isbn10, String openLibraryKey) {
        if (isbn13 != null && bookRepository.existsByIsbn13(isbn13)) {
            return true;
        }
        if (isbn10 != null && bookRepository.existsByIsbn10(isbn10)) {
            return true;
        }
        return openLibraryKey != null && bookRepository.existsByOpenLibraryKey(openLibraryKey);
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
            String truncated = truncate(trimmed, 255);
            if (!seenLower.add(truncated.toLowerCase(Locale.ROOT))) {
                continue;
            }
            Author author = authorRepository.findFirstByNameIgnoreCase(truncated)
                    .orElseGet(() -> authorRepository.save(Author.builder().name(truncated).build()));
            authors.add(author);
        }
        return authors;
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

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }
}
