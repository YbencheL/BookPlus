package com.livremoiplus.client;

import com.livremoiplus.exception.GoogleAuthException;
import java.net.URI;
import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;

@Component
@Slf4j
public class GoogleTokenVerifier {

    private static final Set<String> ALLOWED_ISSUERS = Set.of(
            "https://accounts.google.com",
            "accounts.google.com"
    );
    private static final int MAX_NAME_LENGTH = 150;
    private static final int MAX_URL_LENGTH = 1000;

    public record GoogleUserInfo(String sub, String email, String name, String picture) {
    }

    private final RestClient restClient;
    private final String clientId;
    private final String tokenInfoUrl;

    public GoogleTokenVerifier(
            RestClient externalLibraryRestClient,
            @Value("${app.google.client-id:}") String clientId,
            @Value("${app.google.token-info-url:https://oauth2.googleapis.com/tokeninfo}") String tokenInfoUrl
    ) {
        this.restClient = externalLibraryRestClient;
        this.clientId = clientId != null ? clientId.trim() : "";
        this.tokenInfoUrl = tokenInfoUrl != null ? tokenInfoUrl.trim() : "https://oauth2.googleapis.com/tokeninfo";
    }

    public GoogleUserInfo verify(String idToken) {
        if (clientId.isEmpty()) {
            throw new GoogleAuthException("Google login is not configured");
        }
        if (idToken == null || idToken.isBlank()) {
            throw new GoogleAuthException("Google ID token is required");
        }

        URI uri = UriComponentsBuilder.fromUriString(tokenInfoUrl)
                .queryParam("id_token", idToken.trim())
                .build()
                .encode()
                .toUri();

        ResponseEntity<JsonNode> response;
        try {
            response = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .toEntity(JsonNode.class);
        } catch (RestClientException ex) {
            log.warn("Google tokeninfo verification failed: {}", ex.getMessage());
            throw new GoogleAuthException("Invalid Google ID token", ex);
        }

        JsonNode body = response.getBody();
        if (response.getStatusCode().value() != 200 || body == null || !body.isObject()) {
            throw new GoogleAuthException("Invalid Google ID token");
        }

        String aud = extractString(body, "aud");
        if (!clientId.equals(aud)) {
            throw new GoogleAuthException("Google token audience mismatch");
        }

        String iss = extractString(body, "iss");
        if (iss == null || !ALLOWED_ISSUERS.contains(iss)) {
            throw new GoogleAuthException("Google token issuer is invalid");
        }

        if (!isEmailVerified(body.path("email_verified"))) {
            throw new GoogleAuthException("Google email is not verified");
        }

        Long exp = extractEpochSeconds(body.path("exp"));
        if (exp == null || exp <= Instant.now().getEpochSecond()) {
            throw new GoogleAuthException("Google ID token has expired");
        }

        String sub = extractString(body, "sub");
        String email = extractString(body, "email");
        if (sub == null || email == null) {
            throw new GoogleAuthException("Google ID token is missing required user claims");
        }

        String name = truncate(extractString(body, "name"), MAX_NAME_LENGTH);
        String picture = sanitizePictureUrl(extractString(body, "picture"));
        return new GoogleUserInfo(sub, email.toLowerCase(Locale.ROOT), name, picture);
    }

    private static boolean isEmailVerified(JsonNode node) {
        if (node.isBoolean()) {
            return node.asBoolean();
        }
        if (node.isString()) {
            return "true".equalsIgnoreCase(node.asString().trim());
        }
        return false;
    }

    private static Long extractEpochSeconds(JsonNode node) {
        if (node.isIntegralNumber()) {
            return node.asLong();
        }
        if (node.isString()) {
            try {
                return Long.parseLong(node.asString().trim());
            } catch (NumberFormatException ex) {
                return null;
            }
        }
        return null;
    }

    private static String extractString(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (!value.isString()) {
            return null;
        }
        String trimmed = value.asString().trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }

    private static String sanitizePictureUrl(String url) {
        if (url == null || url.length() > MAX_URL_LENGTH) {
            return null;
        }
        if (url.startsWith("https://") || url.startsWith("http://")) {
            return url;
        }
        return null;
    }
}
