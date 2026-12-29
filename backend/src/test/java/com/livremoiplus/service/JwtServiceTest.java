package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Date;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.UserDetails;

class JwtServiceTest {

    private static final byte[] SECRET_BYTES =
            "livremoiplus-unit-test-secret-key-at-least-32-bytes".getBytes(StandardCharsets.UTF_8);
    private static final String BASE64_SECRET = Base64.getEncoder().encodeToString(SECRET_BYTES);

    private final User user = User.builder()
            .id(12L)
            .fullName("Amina Test")
            .email("Amina@Example.com")
            .passwordHash("hashed")
            .preferredLanguage(BookLanguage.FR)
            .role(UserRole.USER)
            .build();

    @Test
    void generatesExtractsAndValidatesToken() {
        JwtService jwtService = new JwtService(BASE64_SECRET, 3_600_000L);
        String token = jwtService.generateToken(user);

        assertThat(jwtService.extractEmail(token)).isEqualTo("amina@example.com");

        SecretKey key = Keys.hmacShaKeyFor(SECRET_BYTES);
        Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        assertThat(claims.get("uid", Long.class)).isEqualTo(12L);
        assertThat(claims.get("role", String.class)).isEqualTo("USER");

        UserDetails matchingUser = org.springframework.security.core.userdetails.User
                .withUsername("amina@example.com")
                .password("hashed")
                .roles("USER")
                .build();
        UserDetails otherUser = org.springframework.security.core.userdetails.User
                .withUsername("other@example.com")
                .password("hashed")
                .roles("USER")
                .build();

        assertThat(jwtService.isTokenValid(token, matchingUser)).isTrue();
        assertThat(jwtService.isTokenValid(token, otherUser)).isFalse();
    }

    @Test
    void rejectsExpiredToken() {
        JwtService jwtService = new JwtService(BASE64_SECRET, 3_600_000L);
        SecretKey key = Keys.hmacShaKeyFor(SECRET_BYTES);
        String expiredToken = Jwts.builder()
                .subject("amina@example.com")
                .issuedAt(new Date(System.currentTimeMillis() - 10_000L))
                .expiration(new Date(System.currentTimeMillis() - 5_000L))
                .signWith(key)
                .compact();

        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername("amina@example.com")
                .password("hashed")
                .roles("USER")
                .build();

        assertThat(jwtService.isTokenValid(expiredToken, userDetails)).isFalse();
        assertThatThrownBy(() -> jwtService.extractEmail(expiredToken))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void rejectsTamperedSignature() {
        JwtService jwtService = new JwtService(BASE64_SECRET, 3_600_000L);
        String validToken = jwtService.generateToken(user);
        char lastChar = validToken.charAt(validToken.length() - 1);
        String tamperedToken = validToken.substring(0, validToken.length() - 1) + (lastChar == 'a' ? 'b' : 'a');

        UserDetails userDetails = org.springframework.security.core.userdetails.User
                .withUsername("amina@example.com")
                .password("hashed")
                .roles("USER")
                .build();

        assertThat(jwtService.isTokenValid(tamperedToken, userDetails)).isFalse();
    }

    @Test
    void rejectsMissingInvalidBase64OrWeakSecret() {
        String shortSecret = Base64.getEncoder().encodeToString("too-short".getBytes(StandardCharsets.UTF_8));

        assertThatThrownBy(() -> new JwtService("", 3_600_000L))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService("not-valid-base64!!!", 3_600_000L))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService(shortSecret, 3_600_000L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("256 bits");
        assertThatThrownBy(() -> new JwtService(BASE64_SECRET, 0L))
                .isInstanceOf(IllegalStateException.class);
    }
}
