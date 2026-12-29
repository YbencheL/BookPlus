package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.client.GoogleTokenVerifier;
import com.livremoiplus.dto.AuthResponse;
import com.livremoiplus.dto.LoginRequest;
import com.livremoiplus.dto.RegisterRequest;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.DuplicateResourceException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.UserRepository;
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
                "  Yassine@LivreMoi.ma  ",
                "StrongPass123",
                " +212600000000 ",
                " Casablanca ",
                null
        );

        when(userRepository.existsByEmailIgnoreCase("yassine@livremoi.ma")).thenReturn(false);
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
        assertThat(saved.getEmail()).isEqualTo("yassine@livremoi.ma");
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
                "Dup User", "dup@livremoi.ma", "StrongPass123", null, null, BookLanguage.EN
        );
        when(userRepository.existsByEmailIgnoreCase("dup@livremoi.ma")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOf(DuplicateResourceException.class);
        verify(userRepository, never()).save(any());
    }

    @Test
    void loginAuthenticatesAndReturnsAuthResponse() {
        LoginRequest request = new LoginRequest("  Yassine@LivreMoi.ma ", "StrongPass123");
        User user = User.builder()
                .id(9L)
                .fullName("Yassine")
                .email("yassine@livremoi.ma")
                .passwordHash(passwordEncoder.encode("StrongPass123"))
                .preferredLanguage(BookLanguage.FR)
                .role(UserRole.USER)
                .createdAt(Instant.parse("2026-12-29T12:20:00Z"))
                .build();

        when(userRepository.findByEmailIgnoreCase("yassine@livremoi.ma")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("login-jwt");
        when(jwtService.getExpirationMs()).thenReturn(86_400_000L);

        AuthResponse response = authService.login(request);

        verify(authenticationManager).authenticate(
                new UsernamePasswordAuthenticationToken("yassine@livremoi.ma", "StrongPass123")
        );
        assertThat(response.token()).isEqualTo("login-jwt");
        assertThat(response.user().email()).isEqualTo("yassine@livremoi.ma");
    }

    @Test
    void loginThrowsGenericBadCredentialsOnWrongPassword() {
        LoginRequest request = new LoginRequest("yassine@livremoi.ma", "WrongPass");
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
                .email("sara@livremoi.ma")
                .passwordHash("secret-hash")
                .preferredLanguage(BookLanguage.AR)
                .role(UserRole.ADMIN)
                .createdAt(Instant.parse("2026-12-29T12:20:00Z"))
                .build();
        when(userRepository.findByEmailIgnoreCase("sara@livremoi.ma")).thenReturn(Optional.of(user));
        when(userRepository.findByEmailIgnoreCase("gone@livremoi.ma")).thenReturn(Optional.empty());

        UserProfileDto profile = authService.getCurrentUser("Sara@LivreMoi.ma");
        assertThat(profile.id()).isEqualTo(3L);
        assertThat(profile.role()).isEqualTo(UserRole.ADMIN);
        assertThat(profile.preferredLanguage()).isEqualTo(BookLanguage.AR);

        assertThatThrownBy(() -> authService.getCurrentUser("gone@livremoi.ma"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
