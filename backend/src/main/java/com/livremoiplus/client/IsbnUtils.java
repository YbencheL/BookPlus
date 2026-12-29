package com.livremoiplus.client;

import com.livremoiplus.exception.InvalidIsbnException;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

public final class IsbnUtils {

    private static final Pattern ISBN_10_PATTERN = Pattern.compile("^\\d{9}[\\dX]$");
    private static final Pattern ISBN_13_PATTERN = Pattern.compile("^\\d{13}$");

    private IsbnUtils() {
    }

    public static String normalizeAndValidate(String rawIsbn) {
        if (rawIsbn == null || rawIsbn.isBlank()) {
            throw new InvalidIsbnException("ISBN must not be blank");
        }
        String normalized = normalize(rawIsbn);
        if (!isIsbn10(normalized) && !isIsbn13(normalized)) {
            throw new InvalidIsbnException(
                    "Invalid ISBN format: expected 10 characters (digits with optional trailing X) or 13 digits"
            );
        }
        return normalized;
    }

    public static Optional<String> normalizeIfValid(String rawIsbn) {
        if (rawIsbn == null || rawIsbn.isBlank()) {
            return Optional.empty();
        }
        String normalized = normalize(rawIsbn);
        return (isIsbn10(normalized) || isIsbn13(normalized))
                ? Optional.of(normalized)
                : Optional.empty();
    }

    public static boolean isIsbn10(String normalizedIsbn) {
        return normalizedIsbn != null && ISBN_10_PATTERN.matcher(normalizedIsbn).matches();
    }

    public static boolean isIsbn13(String normalizedIsbn) {
        return normalizedIsbn != null && ISBN_13_PATTERN.matcher(normalizedIsbn).matches();
    }

    private static String normalize(String rawIsbn) {
        return rawIsbn.replaceAll("[\\s-]+", "").toUpperCase(Locale.ROOT);
    }
}
