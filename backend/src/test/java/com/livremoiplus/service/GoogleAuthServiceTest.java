package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withBadRequest;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.livremoiplus.client.GoogleTokenVerifier;
import com.livremoiplus.dto.AuthResponse;
import com.livremoiplus.dto.GoogleLoginRequest;
import com.livremoiplus.entity.AuthProvider;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.GoogleAuthException;
import com.livremoiplus.repository.UserRepository;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

@ExtendWith(MockitoExtension.class)
class GoogleAuthServiceTest {

    private static final String CLIENT_ID = "test-client-id.apps.googleusercontent.com";
    private static final String TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo";

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    @Mock
    private AuthenticationManager authenticationManager;

    private MockRestServiceServer mockServer;
    private GoogleTokenVerifier verifier;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        verifier = new GoogleTokenVerifier(builder.build(), CLIENT_ID, TOKEN_INFO_URL);
        authService = new AuthService(
                userRepository, new BCryptPasswordEncoder(), jwtService, authenticationManager, verifier
        );
    }

    @Test
    void validIdTokenCreatesNewGoogleUser() {
        long futureExp = Instant.now().plusSeconds(3600).getEpochSecond();
        String responseJson = """
                {
                  "aud": "%s",
                  "iss": "https://accounts.google.com",
                  "email_verified": "true",
                  "exp": "%d",
                  "sub": "google-sub-123",
                  "email": "Salma@LivreMoi.ma",
                  "name": "Salma Benali",
                  "picture": "https://lh3.googleusercontent.com/avatar.png"
                }
                """.formatted(CLIENT_ID, futureExp);

        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=valid-token"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        when(userRepository.findByGoogleSub("google-sub-123")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("salma@livremoi.ma")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(42L);
            u.setCreatedAt(Instant.now());
            return u;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("app-jwt");
        when(jwtService.getExpirationMs()).thenReturn(86_400_000L);

        AuthResponse response = authService.loginWithGoogle(new GoogleLoginRequest("valid-token"));

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User saved = userCaptor.getValue();
        assertThat(saved.getEmail()).isEqualTo("salma@livremoi.ma");
        assertThat(saved.getFullName()).isEqualTo("Salma Benali");
        assertThat(saved.getPasswordHash()).isNull();
        assertThat(saved.getProvider()).isEqualTo(AuthProvider.GOOGLE);
        assertThat(saved.getGoogleSub()).isEqualTo("google-sub-123");
        assertThat(saved.getAvatarUrl()).isEqualTo("https://lh3.googleusercontent.com/avatar.png");
        assertThat(saved.getRole()).isEqualTo(UserRole.USER);

        assertThat(response.token()).isEqualTo("app-jwt");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.user().id()).isEqualTo(42L);
        mockServer.verify();
    }

    @Test
    void validIdTokenLinksExistingLocalUserAndPreservesRoleAndProvider() {
        long futureExp = Instant.now().plusSeconds(3600).getEpochSecond();
        String responseJson = """
                {
                  "aud": "%s",
                  "iss": "accounts.google.com",
                  "email_verified": true,
                  "exp": %d,
                  "sub": "google-sub-999",
                  "email": "admin@livremoi.ma",
                  "name": "Admin Google",
                  "picture": "https://lh3.googleusercontent.com/admin.png"
                }
                """.formatted(CLIENT_ID, futureExp);

        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=link-token"))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        User existing = User.builder()
                .id(7L)
                .fullName("Local Admin")
                .email("admin@livremoi.ma")
                .passwordHash("bcrypt-hash")
                .provider(AuthProvider.LOCAL)
                .role(UserRole.ADMIN)
                .preferredLanguage(BookLanguage.FR)
                .build();

        when(userRepository.findByGoogleSub("google-sub-999")).thenReturn(Optional.empty());
        when(userRepository.findByEmailIgnoreCase("admin@livremoi.ma")).thenReturn(Optional.of(existing));
        when(userRepository.save(existing)).thenReturn(existing);
        when(jwtService.generateToken(existing)).thenReturn("linked-jwt");
        when(jwtService.getExpirationMs()).thenReturn(86_400_000L);

        AuthResponse response = authService.loginWithGoogle(new GoogleLoginRequest("link-token"));

        assertThat(existing.getGoogleSub()).isEqualTo("google-sub-999");
        assertThat(existing.getRole()).isEqualTo(UserRole.ADMIN);
        assertThat(existing.getProvider()).isEqualTo(AuthProvider.LOCAL);
        assertThat(existing.getAvatarUrl()).isEqualTo("https://lh3.googleusercontent.com/admin.png");
        assertThat(response.token()).isEqualTo("linked-jwt");
        mockServer.verify();
    }

    @Test
    void rejectsAudienceMismatch() {
        long futureExp = Instant.now().plusSeconds(3600).getEpochSecond();
        String responseJson = """
                {
                  "aud": "other-client.apps.googleusercontent.com",
                  "iss": "https://accounts.google.com",
                  "email_verified": "true",
                  "exp": "%d",
                  "sub": "sub-1",
                  "email": "user@example.com"
                }
                """.formatted(futureExp);

        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=bad-aud"))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> authService.loginWithGoogle(new GoogleLoginRequest("bad-aud")))
                .isInstanceOf(GoogleAuthException.class)
                .hasMessageContaining("audience");
        verify(userRepository, never()).save(any());
        mockServer.verify();
    }

    @Test
    void rejectsUnverifiedEmail() {
        long futureExp = Instant.now().plusSeconds(3600).getEpochSecond();
        String responseJson = """
                {
                  "aud": "%s",
                  "iss": "https://accounts.google.com",
                  "email_verified": "false",
                  "exp": "%d",
                  "sub": "sub-1",
                  "email": "user@example.com"
                }
                """.formatted(CLIENT_ID, futureExp);

        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=unverified"))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> authService.loginWithGoogle(new GoogleLoginRequest("unverified")))
                .isInstanceOf(GoogleAuthException.class)
                .hasMessageContaining("verified");
        verify(userRepository, never()).save(any());
        mockServer.verify();
    }

    @Test
    void rejectsExpiredToken() {
        long pastExp = Instant.now().minusSeconds(60).getEpochSecond();
        String responseJson = """
                {
                  "aud": "%s",
                  "iss": "https://accounts.google.com",
                  "email_verified": "true",
                  "exp": "%d",
                  "sub": "sub-1",
                  "email": "user@example.com"
                }
                """.formatted(CLIENT_ID, pastExp);

        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=expired"))
                .andRespond(withSuccess(responseJson, MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> authService.loginWithGoogle(new GoogleLoginRequest("expired")))
                .isInstanceOf(GoogleAuthException.class)
                .hasMessageContaining("expired");
        verify(userRepository, never()).save(any());
        mockServer.verify();
    }

    @Test
    void rejectsInvalidIssuerBlankClientIdAndUpstream400() {
        long futureExp = Instant.now().plusSeconds(3600).getEpochSecond();
        String badIssuer = """
                {
                  "aud": "%s",
                  "iss": "https://evil.example.com",
                  "email_verified": "true",
                  "exp": "%d",
                  "sub": "sub-1",
                  "email": "user@example.com"
                }
                """.formatted(CLIENT_ID, futureExp);

        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=bad-iss"))
                .andRespond(withSuccess(badIssuer, MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo(TOKEN_INFO_URL + "?id_token=bad-token"))
                .andRespond(withBadRequest());

        assertThatThrownBy(() -> verifier.verify("bad-iss"))
                .isInstanceOf(GoogleAuthException.class)
                .hasMessageContaining("issuer");
        assertThatThrownBy(() -> verifier.verify("bad-token"))
                .isInstanceOf(GoogleAuthException.class);

        GoogleTokenVerifier unconfigured = new GoogleTokenVerifier(RestClient.builder().build(), "", TOKEN_INFO_URL);
        assertThatThrownBy(() -> unconfigured.verify("any-token"))
                .isInstanceOf(GoogleAuthException.class)
                .hasMessageContaining("not configured");
        mockServer.verify();
    }
}
