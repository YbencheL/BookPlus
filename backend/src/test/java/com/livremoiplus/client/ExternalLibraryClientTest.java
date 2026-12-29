package com.livremoiplus.client;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.livremoiplus.dto.ExternalBookData;
import com.livremoiplus.exception.ExternalLibraryException;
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
}
