package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.client.GoogleTokenVerifier;
import com.bookme.dto.AuthResponse;
import com.bookme.dto.LoginRequest;
import com.bookme.dto.RegisterRequest;
import com.bookme.dto.UserProfileDto;
import com.bookme.entity.BookLanguage;
import com.bookme.entity.User;
import com.bookme.entity.UserRole;
import com.bookme.exception.DuplicateResourceException;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.UserRepository;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtService jwtService;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private GoogleTokenVerifier googleTokenVerifier;

    private PasswordEncoder passwordEncoder;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        authService = new AuthService(userRepository, passwordEncoder, jwtService, authenticationManager, googleTokenVerifier);
    }

    @Test
    void registerLowercasesEmailHashesPasswordAssignsUserRoleAndReturnsAuthResponse() {
        RegisterRequest request = new RegisterRequest(
                "  Yassine Benali  ",
                "  Yassine@BookMe.ma  ",
                "StrongPass123",
                " +212600000000 ",
                " Casablanca ",
                null
        );

        when(userRepository.existsByEmailIgnoreCase("yassine@bookme.ma")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(9L);
            u.setCreatedAt(Instant.parse("2026-12-29T12:20:00Z"));
            return u;
        });
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-token");
        when(jwtService.getExpirationMs()).thenReturn(86_400_000L);

        AuthResponse response = authService.register(request);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User saved = userCaptor.getValue();
        assertThat(saved.getFullName()).isEqualTo("Yassine Benali");
        assertThat(saved.getEmail()).isEqualTo("yassine@bookme.ma");
        assertThat(saved.getRole()).isEqualTo(UserRole.USER);
        assertThat(saved.getPreferredLanguage()).isEqualTo(BookLanguage.FR);
        assertThat(saved.getPhone()).isEqualTo("+212600000000");
        assertThat(saved.getCity()).isEqualTo("Casablanca");
        assertThat(saved.getPasswordHash()).isNotEqualTo("StrongPass123");
        assertThat(passwordEncoder.matches("StrongPass123", saved.getPasswordHash())).isTrue();

        assertThat(response.token()).isEqualTo("jwt-token");
        assertThat(response.tokenType()).isEqualTo("Bearer");
        assertThat(response.expiresInMs()).isEqualTo(86_400_000L);
        assertThat(response.user().id()).isEqualTo(9L);
        assertThat(response.user().role()).isEqualTo(UserRole.USER);
    }

    @Test
    void registerRejectsDuplicateEmailWithConflictException() {
        RegisterRequest request = new RegisterRequest(
                "Dup User", "dup@bookme.ma", "StrongPass123", null, null, BookLanguage.EN
        );
        when(userRepository.existsByEmailIgnoreCase("dup@bookme.ma")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOf(DuplicateResourceException.class);
        verify(userRepository, never()).save(any());
    }

    @Test
    void loginAuthenticatesAndReturnsAuthResponse() {
        LoginRequest request = new LoginRequest("  Yassine@BookMe.ma ", "StrongPass123");
        User user = User.builder()
                .id(9L)
                .fullName("Yassine")
                .email("yassine@bookme.ma")
                .passwordHash(passwordEncoder.encode("StrongPass123"))
                .preferredLanguage(BookLanguage.FR)
                .role(UserRole.USER)
                .createdAt(Instant.parse("2026-12-29T12:20:00Z"))
                .build();

        when(userRepository.findByEmailIgnoreCase("yassine@bookme.ma")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("login-jwt");
        when(jwtService.getExpirationMs()).thenReturn(86_400_000L);

        AuthResponse response = authService.login(request);

        verify(authenticationManager).authenticate(
                new UsernamePasswordAuthenticationToken("yassine@bookme.ma", "StrongPass123")
        );
        assertThat(response.token()).isEqualTo("login-jwt");
        assertThat(response.user().email()).isEqualTo("yassine@bookme.ma");
    }

    @Test
    void loginThrowsGenericBadCredentialsOnWrongPassword() {
        LoginRequest request = new LoginRequest("yassine@bookme.ma", "WrongPass");
        when(authenticationManager.authenticate(any()))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("Invalid email or password");
        verify(jwtService, never()).generateToken(any());
    }

    @Test
    void getCurrentUserReturnsProfileAndThrowsNotFoundWhenMissing() {
        User user = User.builder()
                .id(3L)
                .fullName("Sara")
                .email("sara@bookme.ma")
                .passwordHash("secret-hash")
                .preferredLanguage(BookLanguage.AR)
                .role(UserRole.ADMIN)
                .createdAt(Instant.parse("2026-12-29T12:20:00Z"))
                .build();
        when(userRepository.findByEmailIgnoreCase("sara@bookme.ma")).thenReturn(Optional.of(user));
        when(userRepository.findByEmailIgnoreCase("gone@bookme.ma")).thenReturn(Optional.empty());

        UserProfileDto profile = authService.getCurrentUser("Sara@BookMe.ma");
        assertThat(profile.id()).isEqualTo(3L);
        assertThat(profile.role()).isEqualTo(UserRole.ADMIN);
        assertThat(profile.preferredLanguage()).isEqualTo(BookLanguage.AR);

        assertThatThrownBy(() -> authService.getCurrentUser("gone@bookme.ma"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
