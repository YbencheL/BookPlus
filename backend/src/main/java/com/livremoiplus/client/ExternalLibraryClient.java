package com.livremoiplus.client;

import com.livremoiplus.dto.ExternalBookData;
import com.livremoiplus.exception.ExternalLibraryException;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

@Component
@Slf4j
public class ExternalLibraryClient {

    public static final String SOURCE_OPEN_LIBRARY = "OPEN_LIBRARY";
    public static final String SOURCE_GOOGLE_BOOKS = "GOOGLE_BOOKS";

    private static final int MAX_TITLE_LENGTH = 500;
    private static final int MAX_PUBLISHER_LENGTH = 255;
    private static final int MAX_URL_LENGTH = 1000;
    private static final Pattern YEAR_PATTERN = Pattern.compile("\\b(1\\d{3}|2\\d{3})\\b");

    private final RestClient restClient;
    private final String openLibraryBaseUrl;
    private final String googleBooksBaseUrl;

    public ExternalLibraryClient(
            RestClient externalLibraryRestClient,
            @Value("${app.external-library.open-library-base-url:https://openlibrary.org}") String openLibraryBaseUrl,
            @Value("${app.external-library.google-books-base-url:https://www.googleapis.com}") String googleBooksBaseUrl
    ) {
        this.restClient = externalLibraryRestClient;
        this.openLibraryBaseUrl = stripTrailingSlash(openLibraryBaseUrl);
        this.googleBooksBaseUrl = stripTrailingSlash(googleBooksBaseUrl);
    }

    public Optional<ExternalBookData> fetchBookByIsbn(String rawIsbn) {
        String isbn = IsbnUtils.normalizeAndValidate(rawIsbn);

        RestClientException openLibraryError = null;
        try {
            Optional<ExternalBookData> openLibraryResult = fetchFromOpenLibrary(isbn);
            if (openLibraryResult.isPresent()) {
                return openLibraryResult;
            }
            log.info("Open Library returned no match for ISBN {}, falling back to Google Books", isbn);
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 404) {
                log.info("Open Library returned 404 for ISBN {}, falling back to Google Books", isbn);
            } else {
                openLibraryError = ex;
                log.warn("Open Library lookup failed for ISBN {}: {}", isbn, ex.getMessage());
            }
        } catch (RestClientException ex) {
            openLibraryError = ex;
            log.warn("Open Library lookup failed for ISBN {}: {}", isbn, ex.getMessage());
        }

        Optional<ExternalBookData> googleResult;
        try {
            googleResult = fetchFromGoogleBooks(isbn);
        } catch (RestClientException ex) {
            log.warn("Google Books lookup failed for ISBN {}: {}", isbn, ex.getMessage());
            String message = openLibraryError != null
                    ? "Failed to fetch book metadata from both Open Library and Google Books for ISBN " + isbn
                    : "Google Books lookup failed after Open Library returned no match for ISBN " + isbn;
            throw new ExternalLibraryException(message, ex);
        }

        if (googleResult.isEmpty() && openLibraryError != null) {
            throw new ExternalLibraryException(
                    "Open Library lookup failed and Google Books returned no match for ISBN " + isbn,
                    openLibraryError
            );
        }
        return googleResult;
    }

    private Optional<ExternalBookData> fetchFromOpenLibrary(String isbn) {
        URI uri = UriComponentsBuilder.fromUriString(openLibraryBaseUrl)
                .path("/api/books")
                .queryParam("bibkeys", "ISBN:" + isbn)
                .queryParam("format", "json")
                .queryParam("jscmd", "data")
                .build()
                .toUri();

        JsonNode root = restClient.get()
                .uri(uri)
                .retrieve()
                .body(JsonNode.class);

        if (root == null || !root.isObject()) {
            return Optional.empty();
        }

        JsonNode bookNode = root.path("ISBN:" + isbn);
        if (!bookNode.isObject()) {
            return Optional.empty();
        }

        String title = truncate(extractString(bookNode, "title"), MAX_TITLE_LENGTH);
        if (title == null) {
            return Optional.empty();
        }

        List<String> authors = extractObjectNames(bookNode.path("authors"));
        String publisher = truncate(firstObjectName(bookNode.path("publishers")), MAX_PUBLISHER_LENGTH);
        Integer publicationYear = parseYear(extractString(bookNode, "publish_date"));
        Integer pageCount = extractPositiveInt(bookNode, "number_of_pages");
        String synopsis = extractOpenLibrarySynopsis(bookNode);

        JsonNode identifiers = bookNode.path("identifiers");
        String isbn10 = firstNormalizedIsbn(identifiers.path("isbn_10"))
                .orElse(IsbnUtils.isIsbn10(isbn) ? isbn : null);
        String isbn13 = firstNormalizedIsbn(identifiers.path("isbn_13"))
                .orElse(IsbnUtils.isIsbn13(isbn) ? isbn : null);

        JsonNode coverNode = bookNode.path("cover");
        String coverImageUrl = sanitizeUrl(firstNonBlank(
                extractString(coverNode, "large"),
                extractString(coverNode, "medium"),
                extractString(coverNode, "small")
        ));

        return Optional.of(new ExternalBookData(
                title,
                authors,
                publisher,
                publicationYear,
                pageCount,
                synopsis,
                isbn10,
                isbn13,
                coverImageUrl,
                SOURCE_OPEN_LIBRARY
        ));
    }

    private Optional<ExternalBookData> fetchFromGoogleBooks(String isbn) {
        URI uri = UriComponentsBuilder.fromUriString(googleBooksBaseUrl)
                .path("/books/v1/volumes")
                .queryParam("q", "isbn:" + isbn)
                .build()
                .toUri();

        JsonNode root = restClient.get()
                .uri(uri)
                .retrieve()
                .body(JsonNode.class);

        if (root == null || !root.isObject()) {
            return Optional.empty();
        }

        JsonNode items = root.path("items");
        if (!items.isArray() || items.isEmpty()) {
            return Optional.empty();
        }

        JsonNode volumeInfo = items.get(0).path("volumeInfo");
        if (!volumeInfo.isObject()) {
            return Optional.empty();
        }

        String title = truncate(extractString(volumeInfo, "title"), MAX_TITLE_LENGTH);
        if (title == null) {
            return Optional.empty();
        }

        List<String> authors = extractStringArray(volumeInfo.path("authors"));
        String publisher = truncate(extractString(volumeInfo, "publisher"), MAX_PUBLISHER_LENGTH);
        Integer publicationYear = parseYear(extractString(volumeInfo, "publishedDate"));
        Integer pageCount = extractPositiveInt(volumeInfo, "pageCount");
        String synopsis = extractString(volumeInfo, "description");

        String isbn10 = IsbnUtils.isIsbn10(isbn) ? isbn : null;
        String isbn13 = IsbnUtils.isIsbn13(isbn) ? isbn : null;
        JsonNode identifiers = volumeInfo.path("industryIdentifiers");
        if (identifiers.isArray()) {
            for (JsonNode identifier : identifiers) {
                String type = extractString(identifier, "type");
                Optional<String> value = IsbnUtils.normalizeIfValid(extractString(identifier, "identifier"));
                if (value.isPresent()) {
                    if ("ISBN_10".equals(type) && IsbnUtils.isIsbn10(value.get())) {
                        isbn10 = value.get();
                    } else if ("ISBN_13".equals(type) && IsbnUtils.isIsbn13(value.get())) {
                        isbn13 = value.get();
                    }
                }
            }
        }

        JsonNode imageLinks = volumeInfo.path("imageLinks");
        String coverImageUrl = sanitizeUrl(upgradeToHttps(firstNonBlank(
                extractString(imageLinks, "thumbnail"),
                extractString(imageLinks, "smallThumbnail")
        )));

        return Optional.of(new ExternalBookData(
                title,
                authors,
                publisher,
                publicationYear,
                pageCount,
                synopsis,
                isbn10,
                isbn13,
                coverImageUrl,
                SOURCE_GOOGLE_BOOKS
        ));
    }

    private static String extractOpenLibrarySynopsis(JsonNode bookNode) {
        JsonNode notes = bookNode.path("notes");
        if (notes.isString()) {
            return normalizeBlank(notes.asString());
        }
        if (notes.isObject()) {
            String value = extractString(notes, "value");
            if (value != null) {
                return value;
            }
        }
        JsonNode excerpts = bookNode.path("excerpts");
        if (excerpts.isArray() && !excerpts.isEmpty()) {
            return extractString(excerpts.get(0), "text");
        }
        return null;
    }

    private static List<String> extractObjectNames(JsonNode arrayNode) {
        if (!arrayNode.isArray()) {
            return List.of();
        }
        Set<String> seenLower = new LinkedHashSet<>();
        List<String> names = new ArrayList<>();
        for (JsonNode item : arrayNode) {
            String name = extractString(item, "name");
            if (name != null && seenLower.add(name.toLowerCase(Locale.ROOT))) {
                names.add(name);
            }
        }
        return names;
    }

    private static String firstObjectName(JsonNode arrayNode) {
        if (!arrayNode.isArray() || arrayNode.isEmpty()) {
            return null;
        }
        return extractString(arrayNode.get(0), "name");
    }

    private static List<String> extractStringArray(JsonNode arrayNode) {
        if (!arrayNode.isArray()) {
            return List.of();
        }
        Set<String> seenLower = new LinkedHashSet<>();
        List<String> values = new ArrayList<>();
        for (JsonNode item : arrayNode) {
            if (item.isString()) {
                String value = normalizeBlank(item.asString());
                if (value != null && seenLower.add(value.toLowerCase(Locale.ROOT))) {
                    values.add(value);
                }
            }
        }
        return values;
    }

    private static Optional<String> firstNormalizedIsbn(JsonNode arrayNode) {
        if (!arrayNode.isArray()) {
            return Optional.empty();
        }
        for (JsonNode item : arrayNode) {
            if (item.isString()) {
                Optional<String> normalized = IsbnUtils.normalizeIfValid(item.asString());
                if (normalized.isPresent()) {
                    return normalized;
                }
            }
        }
        return Optional.empty();
    }

    private static String extractString(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isString() ? normalizeBlank(value.asString()) : null;
    }

    private static Integer extractPositiveInt(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (!value.isIntegralNumber()) {
            return null;
        }
        int parsed = value.asInt();
        return parsed > 0 ? parsed : null;
    }

    private static Integer parseYear(String dateText) {
        if (dateText == null || dateText.isBlank()) {
            return null;
        }
        Matcher matcher = YEAR_PATTERN.matcher(dateText);
        return matcher.find() ? Integer.parseInt(matcher.group(1)) : null;
    }

    private static String firstNonBlank(String... candidates) {
        for (String candidate : candidates) {
            if (candidate != null && !candidate.isBlank()) {
                return candidate;
            }
        }
        return null;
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

    private static String sanitizeUrl(String url) {
        if (url == null || url.length() > MAX_URL_LENGTH) {
            return null;
        }
        return url;
    }

    private static String upgradeToHttps(String url) {
        if (url != null && url.startsWith("http://")) {
            return "https://" + url.substring("http://".length());
        }
        return url;
    }

    private static String stripTrailingSlash(String baseUrl) {
        return baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
    }
}
