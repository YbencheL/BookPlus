package com.bookme.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.client.ExternalLibraryClient;
import com.bookme.dto.ExternalBookData;
import com.bookme.entity.Author;
import com.bookme.entity.Book;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.Category;
import com.bookme.entity.User;
import com.bookme.entity.UserRole;
import com.bookme.repository.AuthorRepository;
import com.bookme.repository.BookRepository;
import com.bookme.repository.CategoryRepository;
import com.bookme.repository.UserRepository;
import com.bookme.service.BookImportService;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

@ExtendWith(MockitoExtension.class)
class DataSeederTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private AuthorRepository authorRepository;

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private BookImportService bookImportService;

    @Mock
    private ExternalLibraryClient externalLibraryClient;

    @Mock
    private TransactionTemplate transactionTemplate;

    private PasswordEncoder passwordEncoder;
    private DataSeeder seeder;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        seeder = new DataSeeder(
                userRepository,
                passwordEncoder,
                bookRepository,
                authorRepository,
                categoryRepository,
                bookImportService,
                externalLibraryClient,
                transactionTemplate
        );
    }

    @Test
    void flagshipCatalogIncludesMultipleEditionsOfHyperionAndTheRoad() {
        List<String> labels = DataSeeder.FLAGSHIP_BOOKS.stream()
                .map(DataSeeder.StarterBook::label)
                .toList();

        assertThat(DataSeeder.FLAGSHIP_BOOKS.size()).isGreaterThanOrEqualTo(25);
        assertThat(labels).contains(
                "Hyperion (Paperback)",
                "Hyperion (Hardcover)",
                "The Fall of Hyperion",
                "Endymion",
                "The Road (Paperback)",
                "The Road (Hardcover)",
                "The Count of Monte Cristo (Penguin Classics)",
                "The Count of Monte Cristo (Modern Library)",
                "Le Comte de Monte-Cristo",
                "Les Misérables",
                "Candide",
                "Vingt mille lieues sous les mers",
                "Germinal",
                "Madame Bovary",
                "Dune",
                "Le Petit Prince",
                "L'Étranger"
        );
        assertThat(DataSeeder.SUBJECT_SEEDS).extracting(DataSeeder.SubjectSeed::subject)
                .containsExactly(
                        "science_fiction", "dystopian", "classics", "philosophy",
                        "literary_fiction", "technology", "fantasy", "psychology",
                        "history", "manga", "mystery", "biography", "business", "programming"
                );
        assertThat(DataSeeder.FRENCH_SUBJECT_SEEDS).extracting(DataSeeder.SubjectSeed::subject)
                .contains("mystery", "fantasy", "psychology");
    }

    @Test
    void seedsAdminWhenMissingAndSkipsPasswordOverwriteWhenExisting() {
        ReflectionTestUtils.setField(seeder, "adminEmail", " Admin@BookMe.ma ");
        ReflectionTestUtils.setField(seeder, "adminPassword", "SeedPass123!");
        ReflectionTestUtils.setField(seeder, "adminName", "Super Admin");
        ReflectionTestUtils.setField(seeder, "booksEnabled", false);

        when(userRepository.findByEmailIgnoreCase("admin@bookme.ma")).thenReturn(Optional.empty());

        seeder.run(null);

        ArgumentCaptor<User> captor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(captor.capture());
        assertThat(captor.getValue().getEmail()).isEqualTo("admin@bookme.ma");
        assertThat(captor.getValue().getRole()).isEqualTo(UserRole.ADMIN);
        assertThat(passwordEncoder.matches("SeedPass123!", captor.getValue().getPasswordHash())).isTrue();

        User existingAdmin = User.builder()
                .id(1L).email("admin@bookme.ma").passwordHash("original-hash").role(UserRole.ADMIN).build();
        when(userRepository.findByEmailIgnoreCase("admin@bookme.ma")).thenReturn(Optional.of(existingAdmin));

        seeder.run(null);

        verify(userRepository, times(1)).save(any());
        assertThat(existingAdmin.getPasswordHash()).isEqualTo("original-hash");
    }

    @Test
    void skipsBulkSubjectSeedWhenCatalogAlreadyAtThresholdAndRunsJunkCleanup() {
        ReflectionTestUtils.setField(seeder, "adminEmail", "");
        ReflectionTestUtils.setField(seeder, "adminPassword", "");
        ReflectionTestUtils.setField(seeder, "booksEnabled", true);

        doAnswer(inv -> {
            TransactionCallback<Integer> callback = inv.getArgument(0);
            return callback.doInTransaction(null);
        }).when(transactionTemplate).execute(any());
        when(bookRepository.softDeleteJunkBooks(anyString(), anyString(), any())).thenReturn(2);
        when(bookRepository.existsByIsbn13(anyString())).thenReturn(true);
        when(externalLibraryClient.searchBooks(anyString(), any(BookLanguage.class), anyInt()))
                .thenThrow(new RuntimeException("Open Library offline"));
        when(bookRepository.countByDeletedAtIsNull()).thenReturn((long) DataSeeder.BULK_SEED_SKIP_THRESHOLD);
        when(bookRepository.countByLanguageAndDeletedAtIsNull(BookLanguage.MA)).thenReturn(10L);
        when(bookRepository.countByLanguageAndDeletedAtIsNull(BookLanguage.AR)).thenReturn(15L);
        when(bookRepository.countActiveByCategorySlugAndLanguage(anyString(), any())).thenReturn(5L);
        when(bookRepository.countActiveByCategorySlug(anyString())).thenReturn(5L);

        seeder.run(null);

        verify(bookRepository).softDeleteJunkBooks(
                eq(ExternalLibraryClient.SPAM_TITLE_POSTGRES_REGEX),
                eq(ExternalLibraryClient.CJK_POSTGRES_REGEX),
                any()
        );
        verify(bookImportService, never()).importBookByIsbn(any(), any());
        verify(externalLibraryClient, never()).searchOpenLibraryBySubject(anyString(), any(), anyInt());
    }

    @Test
    void importExternalResultsSavesArabicBookForArAndRejectsItForEn() {
        doAnswer(inv -> {
            TransactionCallback<Boolean> callback = inv.getArgument(0);
            return callback.doInTransaction(null);
        }).when(transactionTemplate).execute(any());

        ExternalBookData arabic = new ExternalBookData(
                "ألف ليلة وليلة", List.of("نجيب محفوظ"), "دار الشروق", 1982, 320, null,
                null, null, "https://covers.openlibrary.org/b/id/888-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_AR_W"
        );
        when(bookRepository.existsByOpenLibraryKey("/works/OL_AR_W")).thenReturn(false);
        when(authorRepository.findFirstByNameIgnoreCase("نجيب محفوظ")).thenReturn(Optional.empty());
        when(authorRepository.save(any(Author.class))).thenAnswer(inv -> inv.getArgument(0));
        when(categoryRepository.findBySlug("classics"))
                .thenReturn(Optional.of(Category.builder().id(2L).name("Classics").slug("classics").build()));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThat(seeder.importExternalResults(List.of(arabic), "classics", BookLanguage.EN)).isZero();
        assertThat(seeder.importExternalResults(List.of(arabic), "classics", BookLanguage.AR)).isEqualTo(1);

        ArgumentCaptor<Book> captor = ArgumentCaptor.forClass(Book.class);
        verify(bookRepository).save(captor.capture());
        assertThat(captor.getValue().getLanguage()).isEqualTo(BookLanguage.AR);
    }

    @Test
    void seedsMoroccanAndArabicAuthorClassicsOnlyWhenBelowThresholds() {
        assertThat(DataSeeder.MOROCCAN_SEARCHES).extracting(DataSeeder.SubjectSeed::subject)
                .contains(
                        "title:the sacred night author:ben jelloun",
                        "title:for bread alone author:choukri",
                        "title:horses of god author:binebine",
                        "title:le passe simple author:chraibi",
                        "title:chanson douce author:slimani",
                        "title:dreams of trespass author:mernissi",
                        "title:leo africanus author:maalouf"
                );
        assertThat(DataSeeder.ARABIC_AUTHOR_SEARCHES).extracting(DataSeeder.SubjectSeed::subject)
                .contains(
                        "author:Naguib Mahfouz",
                        "author:نجيب محفوظ",
                        "author:غسان كنفاني",
                        "author:توفيق الحكيم",
                        "author:جبران خليل جبران",
                        "author:محمود درويش",
                        "author:رضوى عاشور",
                        "author:أمين معلوف"
                );

        when(bookRepository.countByLanguageAndDeletedAtIsNull(BookLanguage.MA)).thenReturn(0L);
        when(bookRepository.countByLanguageAndDeletedAtIsNull(BookLanguage.AR)).thenReturn(0L);
        when(externalLibraryClient.searchBooks(anyString(), any(BookLanguage.class), anyInt()))
                .thenReturn(List.of());

        seeder.seedMoroccanCatalog();
        seeder.seedArabicAuthorClassics();

        verify(externalLibraryClient, times(DataSeeder.MOROCCAN_SEARCHES.size()))
                .searchBooks(anyString(), eq(BookLanguage.MA), eq(DataSeeder.MOROCCAN_SEARCH_LIMIT));
        verify(externalLibraryClient, times(DataSeeder.ARABIC_AUTHOR_SEARCHES.size()))
                .searchBooks(anyString(), eq(BookLanguage.AR), eq(DataSeeder.ARABIC_AUTHOR_SEARCH_LIMIT));
    }

    @Test
    void importExternalResultsDeduplicatesByIsbnAndOpenLibraryKey() {
        doAnswer(inv -> {
            TransactionCallback<Boolean> callback = inv.getArgument(0);
            return callback.doInTransaction(null);
        }).when(transactionTemplate).execute(any());

        ExternalBookData dupByKey = new ExternalBookData(
                "Existing Work", List.of("Author A"), "Pub", 1990, 300, null,
                null, null, "https://covers.openlibrary.org/b/id/1-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_DUP_W"
        );
        ExternalBookData dupByIsbn13 = new ExternalBookData(
                "Existing ISBN13", List.of("Author B"), "Pub", 1991, 310, null,
                null, "9780553283686", "https://covers.openlibrary.org/b/id/2-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_NEW1_W"
        );
        ExternalBookData dupByIsbn10 = new ExternalBookData(
                "Existing ISBN10", List.of("Author C"), "Pub", 1992, 320, null,
                "0553283685", null, "https://covers.openlibrary.org/b/id/3-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_NEW2_W"
        );
        ExternalBookData brandNew = new ExternalBookData(
                "The Fall of Hyperion", List.of("Dan Simmons"), "Bantam", 1990, 517, null,
                "0553288202", "9780553288209", "https://covers.openlibrary.org/b/id/42-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_FALL_W"
        );

        ExternalBookData spamBook = new ExternalBookData(
                "Earn2Trade Discount Code \"BONUS99\" – Get 60% Off", List.of("Unknown Author"), "Spam",
                2025, 10, null, null, null, null,
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_SPAM_W"
        );
        ExternalBookData japaneseAsEn = new ExternalBookData(
                "おやすみプンプン 1 [Omnibus]", List.of("諫山創"), "Pub",
                2007, 200, null, null, null, "https://covers.openlibrary.org/b/id/99-L.jpg",
                ExternalLibraryClient.SOURCE_OPEN_LIBRARY, "/works/OL_JPN_W"
        );

        when(bookRepository.existsByOpenLibraryKey("/works/OL_DUP_W")).thenReturn(true);
        when(bookRepository.existsByIsbn13("9780553283686")).thenReturn(true);
        when(bookRepository.existsByIsbn10("0553283685")).thenReturn(true);
        when(bookRepository.existsByIsbn13("9780553288209")).thenReturn(false);
        when(bookRepository.existsByIsbn10("0553288202")).thenReturn(false);
        when(bookRepository.existsByOpenLibraryKey("/works/OL_FALL_W")).thenReturn(false);
        when(authorRepository.findFirstByNameIgnoreCase("Dan Simmons")).thenReturn(Optional.empty());
        when(authorRepository.save(any(Author.class))).thenAnswer(inv -> inv.getArgument(0));
        when(categoryRepository.findBySlug("literature-fiction"))
                .thenReturn(Optional.of(Category.builder().id(1L).name("Literature & Fiction").slug("literature-fiction").build()));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        int imported = seeder.importExternalResults(
                List.of(dupByKey, dupByIsbn13, dupByIsbn10, spamBook, japaneseAsEn, brandNew),
                "literature-fiction"
        );

        assertThat(imported).isEqualTo(1);
        ArgumentCaptor<Book> bookCaptor = ArgumentCaptor.forClass(Book.class);
        verify(bookRepository, times(1)).save(bookCaptor.capture());
        Book saved = bookCaptor.getValue();
        assertThat(saved.getTitle()).isEqualTo("The Fall of Hyperion");
        assertThat(saved.getOpenLibraryKey()).isEqualTo("/works/OL_FALL_W");
        assertThat(saved.getIsbn13()).isEqualTo("9780553288209");
        assertThat(saved.getCoverImageUrl()).isEqualTo("https://covers.openlibrary.org/b/id/42-L.jpg");
        assertThat(saved.getImages()).hasSize(1);
        assertThat(saved.getCategories()).extracting(Category::getSlug).containsExactly("literature-fiction");
    }
}
