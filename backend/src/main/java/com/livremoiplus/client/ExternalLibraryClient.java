package com.livremoiplus.client;

import com.livremoiplus.dto.ExternalBookData;
import com.livremoiplus.entity.BookLanguage;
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
    private static final int MAX_CLEAN_TITLE_LENGTH = 160;
    private static final int MIN_CLEAN_TITLE_LENGTH = 2;
    private static final int MAX_PUBLISHER_LENGTH = 255;
    private static final int MAX_URL_LENGTH = 1000;
    private static final int MAX_OPEN_LIBRARY_KEY_LENGTH = 100;
    private static final int MAX_SYNOPSIS_LENGTH = 4000;
    private static final int MAX_SEARCH_LIMIT = 100;
    private static final int MAX_GOOGLE_COVER_FALLBACKS_PER_BATCH = 10;
    private static final String OPEN_LIBRARY_SEARCH_FIELDS =
            "key,title,author_name,first_publish_year,number_of_pages_median,isbn,cover_i,publisher,language,subject";
    private static final Pattern YEAR_PATTERN = Pattern.compile("\\b(1\\d{3}|2\\d{3})\\b");
    private static final Pattern HTML_BREAK_PATTERN = Pattern.compile("(?i)<\\s*(?:br\\s*/?|/?p(?:\\s[^>]*)?|/?div(?:\\s[^>]*)?)\\s*>");
    private static final Pattern HTML_TAG_PATTERN = Pattern.compile("<[^>]+>");
    private static final Pattern EXCESS_NEWLINES_PATTERN = Pattern.compile("\\n{3,}");
    public static final String SPAM_TITLE_POSTGRES_REGEX =
            "discount code|promo code|coupon|bonus[0-9]|% off|earn2trade|free download|pdf download|cracked?\\s+(version|download)|keygen|voucher|giveaway|cheats?|casino|betting";
    public static final String CJK_POSTGRES_REGEX =
            "[\\u3040-\\u30FF\\u3400-\\u4DBF\\u4E00-\\u9FFF\\uAC00-\\uD7AF]";
    private static final Pattern SPAM_PATTERN = Pattern.compile(SPAM_TITLE_POSTGRES_REGEX, Pattern.CASE_INSENSITIVE);
    private static final Pattern CJK_OR_HANGUL_PATTERN = Pattern.compile(CJK_POSTGRES_REGEX);
    private static final Pattern CYRILLIC_PATTERN = Pattern.compile("[\\u0400-\\u04FF]");
    private static final Pattern LATIN_LETTER_PATTERN = Pattern.compile("[A-Za-z\\u00C0-\\u024F]");
    private static final Pattern ARABIC_LETTER_PATTERN = Pattern.compile("[\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF]");
    private static final Pattern NUMERIC_TITLE_PATTERN = Pattern.compile("^\\d{3,4}$");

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

    public List<ExternalBookData> searchOpenLibraryBySubject(String subject, int limit) {
        return searchOpenLibraryBySubject(subject, BookLanguage.EN, limit);
    }

    public List<ExternalBookData> searchOpenLibraryBySubject(String subject, BookLanguage language, int limit) {
        if (subject == null || subject.isBlank()) {
            return List.of();
        }
        int safeLimit = clampLimit(limit);
        String query = "subject:" + subject.trim();
        String langFilter = openLibraryLanguageCode(language);
        if (langFilter != null) {
            query = query + " language:" + langFilter;
        }
        URI uri = UriComponentsBuilder.fromUriString(openLibraryBaseUrl)
                .path("/search.json")
                .queryParam("q", query)
                .queryParam("sort", "rating")
                .queryParam("limit", safeLimit)
                .queryParam("fields", OPEN_LIBRARY_SEARCH_FIELDS)
                .build()
                .encode()
                .toUri();
        return executeOpenLibrarySearch(uri, language, true);
    }

    public List<ExternalBookData> searchBooks(String query, int limit) {
        return searchBooks(query, null, limit);
    }

    public List<ExternalBookData> searchBooks(String query, BookLanguage language, int limit) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        int safeLimit = clampLimit(limit);
        String fullQuery = query.trim();
        String langFilter = openLibraryLanguageCode(language);
        if (langFilter != null && !fullQuery.toLowerCase(Locale.ROOT).contains("language:")) {
            fullQuery = fullQuery + " language:" + langFilter;
        }
        URI uri = UriComponentsBuilder.fromUriString(openLibraryBaseUrl)
                .path("/search.json")
                .queryParam("q", fullQuery)
                .queryParam("limit", safeLimit)
                .queryParam("fields", OPEN_LIBRARY_SEARCH_FIELDS)
                .build()
                .encode()
                .toUri();
        return executeOpenLibrarySearch(uri, language, false);
    }

    public static boolean isCleanBookData(ExternalBookData data, BookLanguage expectedLanguage) {
        if (data == null) {
            return false;
        }

        String title = normalizeBlank(data.title());
        if (title == null || title.length() < MIN_CLEAN_TITLE_LENGTH || title.length() > MAX_CLEAN_TITLE_LENGTH) {
            return false;
        }
        if (SPAM_PATTERN.matcher(title).find()) {
            return false;
        }

        String cover = normalizeBlank(data.coverImageUrl());
        if (cover == null || (!cover.startsWith("https://") && !cover.startsWith("http://"))) {
            return false;
        }

        List<String> authors = filterRealAuthors(data.authors(), expectedLanguage);
        if (authors.isEmpty()) {
            return false;
        }
        for (String author : authors) {
            if (SPAM_PATTERN.matcher(author).find()) {
                return false;
            }
        }

        if (CJK_OR_HANGUL_PATTERN.matcher(title).find()) {
            return false;
        }
        if (expectedLanguage == BookLanguage.AR || expectedLanguage == BookLanguage.MA) {
            if (CYRILLIC_PATTERN.matcher(title).find()) {
                return false;
            }
            return ARABIC_LETTER_PATTERN.matcher(title).find()
                    || LATIN_LETTER_PATTERN.matcher(title).find()
                    || NUMERIC_TITLE_PATTERN.matcher(title).matches();
        }

        // EN, FR, or unspecified: reject Arabic script, Cyrillic, and non-Latin gibberish
        if (CYRILLIC_PATTERN.matcher(title).find()) {
            return false;
        }
        if (expectedLanguage == BookLanguage.EN || expectedLanguage == BookLanguage.FR) {
            if (ARABIC_LETTER_PATTERN.matcher(title).find()) {
                return false;
            }
        }
        return LATIN_LETTER_PATTERN.matcher(title).find() || NUMERIC_TITLE_PATTERN.matcher(title).matches();
    }

    private List<ExternalBookData> executeOpenLibrarySearch(
            URI uri, BookLanguage expectedLanguage, boolean allowGoogleCoverFallback
    ) {
        JsonNode root;
        try {
            root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientException ex) {
            log.warn("Open Library search failed for {}: {}", uri, ex.getMessage());
            throw new ExternalLibraryException("Failed to search Open Library", ex);
        }

        if (root == null || !root.isObject()) {
            return List.of();
        }
        JsonNode docs = root.path("docs");
        if (!docs.isArray() || docs.isEmpty()) {
            return List.of();
        }

        List<ExternalBookData> results = new ArrayList<>();
        int googleFallbackAttempts = 0;
        boolean googleFallbackDisabled = !allowGoogleCoverFallback;

        for (JsonNode doc : docs) {
            if (!doc.isObject()) {
                continue;
            }
            if (!matchesLanguageArray(doc.path("language"), expectedLanguage)) {
                continue;
            }
            String title = truncate(extractString(doc, "title"), MAX_TITLE_LENGTH);
            if (title == null) {
                continue;
            }
            String openLibraryKey = truncate(extractString(doc, "key"), MAX_OPEN_LIBRARY_KEY_LENGTH);
            List<String> authors = filterRealAuthors(extractStringArray(doc.path("author_name")), expectedLanguage);
            String publisher = truncate(firstStringElement(doc.path("publisher")), MAX_PUBLISHER_LENGTH);
            Integer publicationYear = extractPositiveInt(doc, "first_publish_year");
            Integer pageCount = extractPositiveInt(doc, "number_of_pages_median");

            String isbn10 = null;
            String isbn13 = null;
            JsonNode isbns = doc.path("isbn");
            if (isbns.isArray()) {
                for (JsonNode isbnNode : isbns) {
                    if (!isbnNode.isString()) {
                        continue;
                    }
                    Optional<String> normalized = IsbnUtils.normalizeIfValid(isbnNode.asString());
                    if (normalized.isEmpty()) {
                        continue;
                    }
                    String value = normalized.get();
                    if (isbn13 == null && IsbnUtils.isIsbn13(value)) {
                        isbn13 = value;
                    } else if (isbn10 == null && IsbnUtils.isIsbn10(value)) {
                        isbn10 = value;
                    }
                    if (isbn13 != null && isbn10 != null) {
                        break;
                    }
                }
            }

            Integer coverId = extractPositiveInt(doc, "cover_i");
            String coverImageUrl = coverId != null
                    ? sanitizeUrl("https://covers.openlibrary.org/b/id/" + coverId + "-L.jpg")
                    : null;

            String lookupIsbn = isbn13 != null ? isbn13 : isbn10;
            if (coverImageUrl == null && lookupIsbn != null && !googleFallbackDisabled
                    && googleFallbackAttempts < MAX_GOOGLE_COVER_FALLBACKS_PER_BATCH) {
                googleFallbackAttempts++;
                try {
                    coverImageUrl = fetchFromGoogleBooks(lookupIsbn)
                            .map(ExternalBookData::coverImageUrl)
                            .orElse(null);
                } catch (RestClientException ex) {
                    log.warn("Google Books cover fallback failed for ISBN {}; disabling fallback for remainder of batch: {}",
                            lookupIsbn, ex.getMessage());
                    googleFallbackDisabled = true;
                }
            }

            ExternalBookData candidate = new ExternalBookData(
                    title,
                    authors,
                    publisher,
                    publicationYear,
                    pageCount,
                    null,
                    isbn10,
                    isbn13,
                    coverImageUrl,
                    SOURCE_OPEN_LIBRARY,
                    openLibraryKey
            );

            if (isCleanBookData(candidate, expectedLanguage)) {
                results.add(candidate);
            }
        }

        return results;
    }

    private static List<String> filterRealAuthors(List<String> rawAuthors, BookLanguage expectedLanguage) {
        if (rawAuthors == null || rawAuthors.isEmpty()) {
            return List.of();
        }
        List<String> cleaned = new ArrayList<>();
        for (String raw : rawAuthors) {
            String trimmed = normalizeBlank(raw);
            if (trimmed == null) {
                continue;
            }
            String lower = trimmed.toLowerCase(Locale.ROOT);
            if ("unknown author".equals(lower) || "unknown".equals(lower)) {
                continue;
            }
            if (expectedLanguage == BookLanguage.AR || expectedLanguage == BookLanguage.MA) {
                if (!ARABIC_LETTER_PATTERN.matcher(trimmed).find() && !LATIN_LETTER_PATTERN.matcher(trimmed).find()) {
                    continue;
                }
            } else if (!LATIN_LETTER_PATTERN.matcher(trimmed).find()) {
                continue;
            }
            cleaned.add(trimmed);
        }
        return cleaned;
    }

    private static String openLibraryLanguageCode(BookLanguage language) {
        if (language == null) {
            return null;
        }
        return switch (language) {
            case EN -> "eng";
            case FR -> "fre";
            case AR -> "ara";
            case MA -> null;
        };
    }

    private static boolean matchesLanguageArray(JsonNode languageNode, BookLanguage expectedLanguage) {
        if (expectedLanguage == null || !languageNode.isArray() || languageNode.isEmpty()) {
            return true;
        }
        for (JsonNode codeNode : languageNode) {
            if (!codeNode.isString()) {
                continue;
            }
            String code = codeNode.asString().trim().toLowerCase(Locale.ROOT);
            boolean match = switch (expectedLanguage) {
                case EN -> "eng".equals(code);
                case FR -> "fre".equals(code) || "fra".equals(code);
                case AR -> "ara".equals(code);
                case MA -> true;
            };
            if (match) {
                return true;
            }
        }
        return false;
    }

    private static int clampLimit(int limit) {
        return Math.min(Math.max(limit, 1), MAX_SEARCH_LIMIT);
    }

    private static String firstStringElement(JsonNode arrayNode) {
        if (!arrayNode.isArray() || arrayNode.isEmpty()) {
            return null;
        }
        JsonNode first = arrayNode.get(0);
        return first.isString() ? normalizeBlank(first.asString()) : null;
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
        String synopsis = cleanSynopsis(extractOpenLibrarySynopsis(bookNode));

        JsonNode identifiers = bookNode.path("identifiers");
        String isbn10 = firstNormalizedIsbn(identifiers.path("isbn_10"))
                .orElse(IsbnUtils.isIsbn10(isbn) ? isbn : null);
        String isbn13 = firstNormalizedIsbn(identifiers.path("isbn_13"))
                .orElse(IsbnUtils.isIsbn13(isbn) ? isbn : null);

        String workKey = extractFirstWorkKey(bookNode.path("works"));
        if (synopsis == null) {
            synopsis = fetchSynopsis(workKey, isbn13, isbn10, title).orElse(null);
        }

        JsonNode coverNode = bookNode.path("cover");
        String coverImageUrl = sanitizeUrl(firstNonBlank(
                extractString(coverNode, "large"),
                extractString(coverNode, "medium"),
                extractString(coverNode, "small")
        ));
        if (coverImageUrl == null) {
            String firstAuthor = authors.isEmpty() ? null : authors.getFirst();
            coverImageUrl = fetchCoverImageUrl(workKey, isbn13, isbn10, title, firstAuthor).orElse(null);
        }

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
                SOURCE_OPEN_LIBRARY,
                workKey
        ));
    }

    public Optional<String> fetchSynopsis(String openLibraryKey, String isbn13, String isbn10, String title) {
        return fetchSynopsis(openLibraryKey, isbn13, isbn10, title, null);
    }

    public Optional<String> fetchSynopsis(
            String openLibraryKey, String isbn13, String isbn10, String title, BookLanguage language
    ) {
        String key = normalizeBlank(openLibraryKey);
        if (key != null && key.startsWith("/works/")) {
            String fromWork = fetchWorkDescription(key);
            if (fromWork != null) {
                return Optional.of(fromWork);
            }
        }

        String isbn = firstNonBlank(normalizeBlank(isbn13), normalizeBlank(isbn10));
        String cleanTitle = normalizeBlank(title);

        if ((key == null || !key.startsWith("/works/")) && (isbn != null || cleanTitle != null)) {
            String resolvedWorkKey = resolveWorkKeyFromSearch(isbn, cleanTitle);
            if (resolvedWorkKey != null) {
                String fromResolvedWork = fetchWorkDescription(resolvedWorkKey);
                if (fromResolvedWork != null) {
                    return Optional.of(fromResolvedWork);
                }
            }
        }

        if (isbn != null) {
            String fromGoogleIsbn = fetchGoogleBooksDescriptionByQuery("isbn:" + isbn);
            if (fromGoogleIsbn != null) {
                return Optional.of(fromGoogleIsbn);
            }
        }

        if (cleanTitle != null) {
            String fromGoogleTitle = fetchGoogleBooksDescriptionByQuery("intitle:" + cleanTitle);
            if (fromGoogleTitle != null) {
                return Optional.of(fromGoogleTitle);
            }
        }

        if (cleanTitle != null) {
            String fromWiki = fetchWikipediaSummary(cleanTitle, language);
            if (fromWiki != null) {
                return Optional.of(fromWiki);
            }
        }

        return Optional.empty();
    }

    public Optional<String> fetchCoverImageUrl(
            String openLibraryKey, String isbn13, String isbn10, String title, String author
    ) {
        String isbn = firstNonBlank(normalizeBlank(isbn13), normalizeBlank(isbn10));
        if (isbn != null) {
            String byIsbn = fetchOpenLibrarySearchCover(isbn, 1);
            if (byIsbn != null) {
                return Optional.of(byIsbn);
            }
        }

        String cleanTitle = normalizeBlank(title);
        String cleanAuthor = normalizeBlank(author);
        if (cleanTitle != null) {
            String query = cleanAuthor != null
                    ? "title:" + cleanTitle + " author:" + cleanAuthor
                    : "title:" + cleanTitle;
            String byTitle = fetchOpenLibrarySearchCover(query, 3);
            if (byTitle != null) {
                return Optional.of(byTitle);
            }
        }

        if (isbn != null) {
            String googleByIsbn = fetchGoogleBooksCover("isbn:" + isbn);
            if (googleByIsbn != null) {
                return Optional.of(googleByIsbn);
            }
        }
        if (cleanTitle != null) {
            String googleQuery = cleanAuthor != null
                    ? "intitle:" + cleanTitle + "+inauthor:" + cleanAuthor
                    : "intitle:" + cleanTitle;
            String googleByTitle = fetchGoogleBooksCover(googleQuery);
            if (googleByTitle != null) {
                return Optional.of(googleByTitle);
            }
        }
        return Optional.empty();
    }

    private String fetchOpenLibrarySearchCover(String query, int limit) {
        URI uri = UriComponentsBuilder.fromUriString(openLibraryBaseUrl)
                .path("/search.json")
                .queryParam("q", query)
                .queryParam("fields", "cover_i")
                .queryParam("limit", limit)
                .build()
                .encode()
                .toUri();
        try {
            JsonNode root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (root == null || !root.isObject()) {
                return null;
            }
            JsonNode docs = root.path("docs");
            if (!docs.isArray()) {
                return null;
            }
            for (JsonNode doc : docs) {
                Integer coverId = extractPositiveInt(doc, "cover_i");
                if (coverId != null) {
                    return sanitizeUrl("https://covers.openlibrary.org/b/id/" + coverId + "-L.jpg");
                }
            }
            return null;
        } catch (RestClientException ex) {
            log.warn("Open Library cover lookup failed for '{}': {}", query, ex.getMessage());
            return null;
        }
    }

    private String fetchGoogleBooksCover(String query) {
        URI uri = UriComponentsBuilder.fromUriString(googleBooksBaseUrl)
                .path("/books/v1/volumes")
                .queryParam("q", query)
                .queryParam("maxResults", 3)
                .build()
                .encode()
                .toUri();
        try {
            JsonNode root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (root == null || !root.isObject()) {
                return null;
            }
            JsonNode items = root.path("items");
            if (!items.isArray()) {
                return null;
            }
            for (JsonNode item : items) {
                JsonNode imageLinks = item.path("volumeInfo").path("imageLinks");
                String url = sanitizeUrl(upgradeToHttps(firstNonBlank(
                        extractString(imageLinks, "thumbnail"),
                        extractString(imageLinks, "smallThumbnail")
                )));
                if (url != null) {
                    return url;
                }
            }
            return null;
        } catch (RestClientException ex) {
            log.warn("Google Books cover lookup failed for '{}': {}", query, ex.getMessage());
            return null;
        }
    }

    private String resolveWorkKeyFromSearch(String isbn, String title) {
        String query = isbn != null ? isbn : title;
        URI uri = UriComponentsBuilder.fromUriString(openLibraryBaseUrl)
                .path("/search.json")
                .queryParam("q", query)
                .queryParam("fields", "key")
                .queryParam("limit", 1)
                .build()
                .encode()
                .toUri();
        try {
            JsonNode root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (root == null || !root.isObject()) {
                return null;
            }
            JsonNode docs = root.path("docs");
            if (!docs.isArray() || docs.isEmpty()) {
                return null;
            }
            String key = extractString(docs.get(0), "key");
            return (key != null && key.startsWith("/works/")) ? truncate(key, MAX_OPEN_LIBRARY_KEY_LENGTH) : null;
        } catch (RestClientException ex) {
            log.warn("Open Library work key lookup failed for '{}': {}", query, ex.getMessage());
            return null;
        }
    }

    private String fetchWorkDescription(String workKey) {
        String path = workKey.endsWith(".json") ? workKey : workKey + ".json";
        URI uri = UriComponentsBuilder.fromUriString(openLibraryBaseUrl)
                .path(path)
                .build()
                .encode()
                .toUri();
        try {
            JsonNode root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (root == null || !root.isObject()) {
                return null;
            }
            return cleanSynopsis(extractDescriptionField(root.path("description")));
        } catch (RestClientException ex) {
            log.warn("Open Library work description lookup failed for {}: {}", workKey, ex.getMessage());
            return null;
        }
    }

    private String fetchGoogleBooksDescriptionByQuery(String query) {
        URI uri = UriComponentsBuilder.fromUriString(googleBooksBaseUrl)
                .path("/books/v1/volumes")
                .queryParam("q", query)
                .queryParam("maxResults", 3)
                .build()
                .encode()
                .toUri();
        try {
            JsonNode root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (root == null || !root.isObject()) {
                return null;
            }
            JsonNode items = root.path("items");
            if (!items.isArray()) {
                return null;
            }
            for (JsonNode item : items) {
                String cleaned = cleanSynopsis(extractString(item.path("volumeInfo"), "description"));
                if (cleaned != null) {
                    return cleaned;
                }
            }
            return null;
        } catch (RestClientException ex) {
            log.warn("Google Books synopsis lookup failed for '{}': {}", query, ex.getMessage());
            return null;
        }
    }

    private String fetchWikipediaSummary(String title, BookLanguage language) {
        String cleanTitle = title.replaceAll("\\s*\\([^)]*\\)\\s*", " ").trim();
        if (cleanTitle.isEmpty()) {
            return null;
        }
        String primaryHost = switch (language != null ? language : BookLanguage.EN) {
            case FR -> "https://fr.wikipedia.org";
            case AR, MA -> "https://ar.wikipedia.org";
            case EN -> "https://en.wikipedia.org";
        };
        String summary = queryWikipediaHost(primaryHost, cleanTitle);
        if (summary != null) {
            return summary;
        }
        if (!"https://en.wikipedia.org".equals(primaryHost)) {
            return queryWikipediaHost("https://en.wikipedia.org", cleanTitle);
        }
        return null;
    }

    private String queryWikipediaHost(String host, String title) {
        String slug = title.replace(' ', '_');
        URI uri = UriComponentsBuilder.fromUriString(host)
                .path("/api/rest_v1/page/summary/{title}")
                .buildAndExpand(slug)
                .encode()
                .toUri();
        try {
            JsonNode root = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(JsonNode.class);
            if (root == null || !root.isObject()) {
                return null;
            }
            String type = extractString(root, "type");
            if ("disambiguation".equalsIgnoreCase(type)) {
                return null;
            }
            return cleanSynopsis(extractString(root, "extract"));
        } catch (RestClientException ex) {
            log.debug("Wikipedia summary lookup failed for '{}' on {}: {}", title, host, ex.getMessage());
            return null;
        }
    }

    private static String extractFirstWorkKey(JsonNode worksNode) {
        if (!worksNode.isArray() || worksNode.isEmpty()) {
            return null;
        }
        String key = extractString(worksNode.get(0), "key");
        return (key != null && key.startsWith("/works/")) ? truncate(key, MAX_OPEN_LIBRARY_KEY_LENGTH) : null;
    }

    private static String extractDescriptionField(JsonNode node) {
        if (node.isString()) {
            return normalizeBlank(node.asString());
        }
        if (node.isObject()) {
            return extractString(node, "value");
        }
        return null;
    }

    static String cleanSynopsis(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String text = HTML_BREAK_PATTERN.matcher(raw).replaceAll("\n");
        text = HTML_TAG_PATTERN.matcher(text).replaceAll("");
        text = text.replace("&amp;", "&")
                .replace("&quot;", "\"")
                .replace("&#39;", "'")
                .replace("&apos;", "'")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&nbsp;", " ");

        String[] lines = text.split("\\r?\\n");
        StringBuilder normalized = new StringBuilder(text.length());
        for (int i = 0; i < lines.length; i++) {
            String trimmedLine = lines[i].trim();
            if (i > 0) {
                normalized.append('\n');
            }
            normalized.append(trimmedLine);
        }

        String collapsed = EXCESS_NEWLINES_PATTERN.matcher(normalized.toString()).replaceAll("\n\n").trim();
        if (collapsed.isEmpty()) {
            return null;
        }
        if (collapsed.length() <= MAX_SYNOPSIS_LENGTH) {
            return collapsed;
        }
        int cut = collapsed.lastIndexOf(' ', MAX_SYNOPSIS_LENGTH);
        return (cut > MAX_SYNOPSIS_LENGTH / 2 ? collapsed.substring(0, cut) : collapsed.substring(0, MAX_SYNOPSIS_LENGTH)).trim();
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
        String synopsis = cleanSynopsis(extractString(volumeInfo, "description"));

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
