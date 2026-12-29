package com.livremoiplus.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.livremoiplus.dto.ExternalBookData;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.exception.ExternalLibraryException;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class ExternalLibraryClientTest {

    private static final String OPEN_LIBRARY_BASE = "https://openlibrary.org";
    private static final String GOOGLE_BOOKS_BASE = "https://www.googleapis.com";
    private static final String ISBN_13 = "9780441172719";
    private static final String OPEN_LIBRARY_URL =
            OPEN_LIBRARY_BASE + "/api/books?bibkeys=ISBN:" + ISBN_13 + "&format=json&jscmd=data";
    private static final String GOOGLE_BOOKS_URL =
            GOOGLE_BOOKS_BASE + "/books/v1/volumes?q=isbn:" + ISBN_13;

    private MockRestServiceServer mockServer;
    private ExternalLibraryClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        client = new ExternalLibraryClient(builder.build(), OPEN_LIBRARY_BASE, GOOGLE_BOOKS_BASE);
    }

    @Test
    void returnsOpenLibraryDataWhenFound() {
        String body = """
                {
                  "ISBN:9780441172719": {
                    "title": "Dune",
                    "authors": [{"name": "Frank Herbert"}],
                    "publishers": [{"name": "Ace Books"}],
                    "publish_date": "August 1, 1990",
                    "number_of_pages": 896,
                    "notes": "Desert planet epic.",
                    "identifiers": {
                      "isbn_10": ["0441172717"],
                      "isbn_13": ["9780441172719"]
                    },
                    "cover": {
                      "medium": "https://covers.openlibrary.org/b/id/1-M.jpg",
                      "large": "https://covers.openlibrary.org/b/id/1-L.jpg"
                    }
                  }
                }
                """;

        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(body, MediaType.APPLICATION_JSON));

        Optional<ExternalBookData> result = client.fetchBookByIsbn("978-0-441-17271-9");

        assertThat(result).isPresent();
        ExternalBookData data = result.get();
        assertThat(data.source()).isEqualTo(ExternalLibraryClient.SOURCE_OPEN_LIBRARY);
        assertThat(data.title()).isEqualTo("Dune");
        assertThat(data.authors()).containsExactly("Frank Herbert");
        assertThat(data.publisher()).isEqualTo("Ace Books");
        assertThat(data.publicationYear()).isEqualTo(1990);
        assertThat(data.pageCount()).isEqualTo(896);
        assertThat(data.synopsis()).isEqualTo("Desert planet epic.");
        assertThat(data.isbn10()).isEqualTo("0441172717");
        assertThat(data.isbn13()).isEqualTo(ISBN_13);
        assertThat(data.coverImageUrl()).isEqualTo("https://covers.openlibrary.org/b/id/1-L.jpg");
        mockServer.verify();
    }

    @Test
    void fallsBackToGoogleBooksWhenOpenLibraryReturnsEmpty() {
        String googleBody = """
                {
                  "totalItems": 1,
                  "items": [
                    {
                      "volumeInfo": {
                        "title": "Dune",
                        "authors": ["Frank Herbert"],
                        "publisher": "Penguin",
                        "publishedDate": "2019-06-04",
                        "pageCount": 688,
                        "description": "Google Books synopsis.",
                        "industryIdentifiers": [
                          {"type": "ISBN_10", "identifier": "0441172717"},
                          {"type": "ISBN_13", "identifier": "9780441172719"}
                        ],
                        "imageLinks": {
                          "thumbnail": "http://books.google.com/books/content?id=abc"
                        }
                      }
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(GOOGLE_BOOKS_URL))
                .andRespond(withSuccess(googleBody, MediaType.APPLICATION_JSON));

        Optional<ExternalBookData> result = client.fetchBookByIsbn(ISBN_13);

        assertThat(result).isPresent();
        ExternalBookData data = result.get();
        assertThat(data.source()).isEqualTo(ExternalLibraryClient.SOURCE_GOOGLE_BOOKS);
        assertThat(data.title()).isEqualTo("Dune");
        assertThat(data.publicationYear()).isEqualTo(2019);
        assertThat(data.pageCount()).isEqualTo(688);
        assertThat(data.coverImageUrl()).isEqualTo("https://books.google.com/books/content?id=abc");
        mockServer.verify();
    }

    @Test
    void fallsBackToGoogleBooksWhenOpenLibraryFails() {
        String googleBody = """
                {
                  "totalItems": 1,
                  "items": [
                    {
                      "volumeInfo": {
                        "title": "Dune",
                        "authors": ["Frank Herbert"]
                      }
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andRespond(withServerError());
        mockServer.expect(requestTo(GOOGLE_BOOKS_URL))
                .andRespond(withSuccess(googleBody, MediaType.APPLICATION_JSON));

        Optional<ExternalBookData> result = client.fetchBookByIsbn(ISBN_13);

        assertThat(result).isPresent();
        assertThat(result.get().source()).isEqualTo(ExternalLibraryClient.SOURCE_GOOGLE_BOOKS);
        mockServer.verify();
    }

    @Test
    void returnsEmptyWhenBothProvidersMiss() {
        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(GOOGLE_BOOKS_URL))
                .andRespond(withSuccess("{\"totalItems\": 0}", MediaType.APPLICATION_JSON));

        assertThat(client.fetchBookByIsbn(ISBN_13)).isEmpty();
        mockServer.verify();
    }

    @Test
    void throwsExternalLibraryExceptionWhenBothProvidersFail() {
        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andRespond(withServerError());
        mockServer.expect(requestTo(GOOGLE_BOOKS_URL))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        assertThatThrownBy(() -> client.fetchBookByIsbn(ISBN_13))
                .isInstanceOf(ExternalLibraryException.class)
                .hasMessageContaining("both Open Library and Google Books");
        mockServer.verify();
    }

    @Test
    void throwsExternalLibraryExceptionWhenOpenLibraryMissesAndGoogleBooksFails() {
        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(GOOGLE_BOOKS_URL))
                .andRespond(withStatus(HttpStatus.BAD_GATEWAY));

        assertThatThrownBy(() -> client.fetchBookByIsbn(ISBN_13))
                .isInstanceOf(ExternalLibraryException.class);
        mockServer.verify();
    }

    @Test
    void throwsExternalLibraryExceptionWhenOpenLibraryFailsAndGoogleBooksMisses() {
        mockServer.expect(requestTo(OPEN_LIBRARY_URL))
                .andRespond(withServerError());
        mockServer.expect(requestTo(GOOGLE_BOOKS_URL))
                .andRespond(withSuccess("{\"totalItems\": 0}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> client.fetchBookByIsbn(ISBN_13))
                .isInstanceOf(ExternalLibraryException.class)
                .hasMessageContaining("Open Library lookup failed and Google Books returned no match");
        mockServer.verify();
    }

    @Test
    void searchesOpenLibraryBySubjectUsesCoverIdAndFallsBackToGoogleThumbnail() {
        String searchBody = """
                {
                  "docs": [
                    {
                      "key": "/works/OL1W",
                      "title": "Hyperion",
                      "author_name": ["Dan Simmons"],
                      "first_publish_year": 1989,
                      "isbn": ["0553283685", "9780553283686"],
                      "cover_i": 12345,
                      "publisher": ["Bantam"],
                      "number_of_pages_median": 482
                    },
                    {
                      "key": "/works/OL2W",
                      "title": "The Road",
                      "author_name": ["Cormac McCarthy"],
                      "first_publish_year": 2006,
                      "isbn": ["9780307387899"]
                    }
                  ]
                }
                """;
        String googleBody = """
                {
                  "items": [
                    {
                      "volumeInfo": {
                        "title": "The Road",
                        "imageLinks": {
                          "thumbnail": "http://books.google.com/books/content?id=road"
                        }
                      }
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo(OPEN_LIBRARY_BASE
                        + "/search.json?q=subject:science_fiction%20language:eng&sort=rating&limit=100"
                        + "&fields=key,title,author_name,first_publish_year,number_of_pages_median,isbn,cover_i,publisher,language,subject"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(searchBody, MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(GOOGLE_BOOKS_BASE + "/books/v1/volumes?q=isbn:9780307387899"))
                .andRespond(withSuccess(googleBody, MediaType.APPLICATION_JSON));

        List<ExternalBookData> results = client.searchOpenLibraryBySubject("science_fiction", 100);

        assertThat(results).hasSize(2);
        assertThat(results.get(0).openLibraryKey()).isEqualTo("/works/OL1W");
        assertThat(results.get(0).isbn13()).isEqualTo("9780553283686");
        assertThat(results.get(0).isbn10()).isEqualTo("0553283685");
        assertThat(results.get(0).coverImageUrl()).isEqualTo("https://covers.openlibrary.org/b/id/12345-L.jpg");
        assertThat(results.get(1).openLibraryKey()).isEqualTo("/works/OL2W");
        assertThat(results.get(1).coverImageUrl()).isEqualTo("https://books.google.com/books/content?id=road");
        mockServer.verify();
    }

    @Test
    void isCleanBookDataFiltersSpamCjkAuthorlessCoverlessAndAcceptsClassics() {
        String cover = "https://covers.openlibrary.org/b/id/8231990-L.jpg";

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "Earn2Trade Discount Code \"BONUS99\" – Get 60% Off", List.of("Promo Team"),
                null, 2025, null, null, null, null, cover, "OPEN_LIBRARY", "/works/OL_SPAM"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "おやすみプンプン 1 [Omnibus]", List.of("Inio Asano"),
                null, 2007, null, null, null, null, cover, "OPEN_LIBRARY", "/works/OL_CJK"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "Attack on Titan", List.of("諫山創"),
                null, 2009, null, null, null, null, cover, "OPEN_LIBRARY", "/works/OL_CJK_AUTH"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "Some Book", List.of("Unknown Author"),
                null, 2020, null, null, null, null, cover, "OPEN_LIBRARY", "/works/OL_UNK"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "The Count of Monte Cristo", List.of("Alexandre Dumas"),
                null, 1844, null, null, null, null, null, "OPEN_LIBRARY", "/works/OL_NOCOVER"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "A", List.of("Real Author"),
                null, 2020, null, null, null, null, cover, "OPEN_LIBRARY", "/works/OL_SHORT"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "Война и мир", List.of("Leo Tolstoy"),
                null, 1869, null, null, null, null, cover, "OPEN_LIBRARY", "/works/OL_CYR"
        ), BookLanguage.EN)).isFalse();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "The Count of Monte Cristo", List.of("Alexandre Dumas"),
                "Penguin Classics", 1844, 1276, null, null, "9780140449266", cover, "OPEN_LIBRARY", "/works/OL_OK1"
        ), BookLanguage.EN)).isTrue();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "Hyperion", List.of("Dan Simmons"),
                "Bantam", 1989, 482, null, null, "9780553283686", cover, "OPEN_LIBRARY", "/works/OL_OK2"
        ), BookLanguage.EN)).isTrue();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "1984", List.of("George Orwell"),
                "Signet", 1949, 328, null, null, "9780451524935", cover, "OPEN_LIBRARY", "/works/OL_1984"
        ), BookLanguage.EN)).isTrue();

        assertThat(ExternalLibraryClient.isCleanBookData(new ExternalBookData(
                "Le Comte de Monte-Cristo", List.of("Alexandre Dumas"),
                "Livre de Poche", 1844, 1500, null, null, "9782253098003", cover, "OPEN_LIBRARY", "/works/OL_FR"
        ), BookLanguage.FR)).isTrue();
    }

    @Test
    void searchBooksFiltersOutSpamWrongLanguageAndStripsPureCjkAuthorTokens() {
        String searchBody = """
                {
                  "docs": [
                    {
                      "key": "/works/OL_SPAM",
                      "title": "Earn2Trade Discount Code BONUS99 - 60% Off",
                      "author_name": ["Unknown Author"],
                      "cover_i": 111,
                      "language": ["eng"]
                    },
                    {
                      "key": "/works/OL_JPN",
                      "title": "Attack on Titan",
                      "author_name": ["Hajime Isayama", "諫山創"],
                      "cover_i": 222,
                      "language": ["jpn"]
                    },
                    {
                      "key": "/works/OL_AOT",
                      "title": "Attack on Titan",
                      "author_name": ["Hajime Isayama", "諫山創"],
                      "cover_i": 333,
                      "language": ["eng"]
                    },
                    {
                      "key": "/works/OL_NOCOV",
                      "title": "The Count of Monte Cristo",
                      "author_name": ["Alexandre Dumas"],
                      "language": ["eng"]
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo(OPEN_LIBRARY_BASE
                        + "/search.json?q=attack%20language:eng&limit=20"
                        + "&fields=key,title,author_name,first_publish_year,number_of_pages_median,isbn,cover_i,publisher,language,subject"))
                .andRespond(withSuccess(searchBody, MediaType.APPLICATION_JSON));

        List<ExternalBookData> results = client.searchBooks("attack", BookLanguage.EN, 20);

        assertThat(results).hasSize(1);
        assertThat(results.getFirst().openLibraryKey()).isEqualTo("/works/OL_AOT");
        assertThat(results.getFirst().authors()).containsExactly("Hajime Isayama");
        mockServer.verify();
    }

    @Test
    void fetchSynopsisHandlesPlainStringObjectAndGoogleHtmlFallback() {
        mockServer.expect(requestTo(OPEN_LIBRARY_BASE + "/works/OL_PLAIN.json"))
                .andRespond(withSuccess("{\"description\":\"A sweeping space opera.\"}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(OPEN_LIBRARY_BASE + "/works/OL_OBJ.json"))
                .andRespond(withSuccess(
                        "{\"description\":{\"type\":\"/type/text\",\"value\":\"<p>Set on <b>Hyperion</b> &amp; beyond.<br/>Classic.</p>\"}}",
                        MediaType.APPLICATION_JSON
                ));
        mockServer.expect(requestTo(OPEN_LIBRARY_BASE + "/works/OL_EMPTY.json"))
                .andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(GOOGLE_BOOKS_BASE + "/books/v1/volumes?q=isbn:9780553283686&maxResults=3"))
                .andRespond(withSuccess(
                        "{\"items\":[{\"volumeInfo\":{\"description\":\"<p>Pilgrim&#39;s &quot;tale&quot;.<br><br>End.</p>\"}}]}",
                        MediaType.APPLICATION_JSON
                ));

        assertThat(client.fetchSynopsis("/works/OL_PLAIN", null, null, "Hyperion"))
                .contains("A sweeping space opera.");
        assertThat(client.fetchSynopsis("/works/OL_OBJ", null, null, "Hyperion"))
                .contains("Set on Hyperion & beyond.\nClassic.");
        assertThat(client.fetchSynopsis("/works/OL_EMPTY", "9780553283686", null, "Hyperion"))
                .contains("Pilgrim's \"tale\".\n\nEnd.");
        mockServer.verify();
    }

    @Test
    void isCleanBookDataAllowsArabicForArAndRejectsArabicForEnAndFr() {
        String cover = "https://covers.openlibrary.org/b/id/555-L.jpg";
        ExternalBookData arabicBook = new ExternalBookData(
                "ألف ليلة وليلة", List.of("مجهول"), "دار", 1900, 400, null,
                null, null, cover, "OPEN_LIBRARY", "/works/OL_AR1"
        );

        assertThat(ExternalLibraryClient.isCleanBookData(arabicBook, BookLanguage.AR)).isTrue();
        assertThat(ExternalLibraryClient.isCleanBookData(arabicBook, BookLanguage.MA)).isTrue();
        assertThat(ExternalLibraryClient.isCleanBookData(arabicBook, BookLanguage.EN)).isFalse();
        assertThat(ExternalLibraryClient.isCleanBookData(arabicBook, BookLanguage.FR)).isFalse();
    }

    @Test
    void fetchCoverImageUrlTriesOpenLibraryThenFallsBackToGoogleBooks() {
        mockServer.expect(requestTo(OPEN_LIBRARY_BASE + "/search.json?q=9782253006329&fields=cover_i&limit=1"))
                .andRespond(withSuccess("{\"docs\":[{\"cover_i\":98765}]}", MediaType.APPLICATION_JSON));

        mockServer.expect(requestTo(OPEN_LIBRARY_BASE + "/search.json?q=9780000000001&fields=cover_i&limit=1"))
                .andRespond(withSuccess("{\"docs\":[]}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(OPEN_LIBRARY_BASE
                        + "/search.json?q=title:Vingt%20mille%20lieues%20author:Jules%20Verne&fields=cover_i&limit=3"))
                .andRespond(withSuccess("{\"docs\":[]}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(GOOGLE_BOOKS_BASE + "/books/v1/volumes?q=isbn:9780000000001&maxResults=3"))
                .andRespond(withSuccess(
                        "{\"items\":[{\"volumeInfo\":{\"imageLinks\":{\"thumbnail\":\"http://books.google.com/cover.jpg\"}}}]}",
                        MediaType.APPLICATION_JSON
                ));

        assertThat(client.fetchCoverImageUrl(null, "9782253006329", null, "Vingt mille lieues", "Jules Verne"))
                .contains("https://covers.openlibrary.org/b/id/98765-L.jpg");
        assertThat(client.fetchCoverImageUrl(null, "9780000000001", null, "Vingt mille lieues", "Jules Verne"))
                .contains("https://books.google.com/cover.jpg");
        mockServer.verify();
    }
}
