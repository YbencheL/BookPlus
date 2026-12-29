package com.livremoiplus.service;

import com.livremoiplus.client.GoogleTokenVerifier;
import com.livremoiplus.client.GoogleTokenVerifier.GoogleUserInfo;
import com.livremoiplus.dto.AuthResponse;
import com.livremoiplus.dto.GoogleLoginRequest;
import com.livremoiplus.dto.LoginRequest;
import com.livremoiplus.dto.RegisterRequest;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.entity.AuthProvider;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.User;
import com.livremoiplus.entity.UserRole;
import com.livremoiplus.exception.DuplicateResourceException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.UserRepository;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String TOKEN_TYPE_BEARER = "Bearer";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;
    private final GoogleTokenVerifier googleTokenVerifier;

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("An account with email " + email + " already exists");
        }

        User user = User.builder()
                .fullName(request.fullName().trim())
                .email(email)
                .passwordHash(passwordEncoder.encode(request.password()))
                .phone(normalizeBlank(request.phone()))
                .city(normalizeBlank(request.city()))
                .preferredLanguage(request.preferredLanguage() != null ? request.preferredLanguage() : BookLanguage.FR)
                .role(UserRole.USER)
                .build();

        User saved = userRepository.save(user);
        return buildAuthResponse(saved);
    }

    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.password())
            );
        } catch (AuthenticationException ex) {
            throw new BadCredentialsException("Invalid email or password");
        }

        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));
        return buildAuthResponse(user);
    }

    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest request) {
        GoogleUserInfo googleUser = googleTokenVerifier.verify(request.idToken());
        String email = normalizeEmail(googleUser.email());

        User user = userRepository.findByGoogleSub(googleUser.sub()).orElse(null);
        if (user != null) {
            if (isBlank(user.getAvatarUrl()) && !isBlank(googleUser.picture())) {
                user.setAvatarUrl(googleUser.picture());
                user = userRepository.save(user);
            }
            return buildAuthResponse(user);
        }

        User existingByEmail = userRepository.findByEmailIgnoreCase(email).orElse(null);
        if (existingByEmail != null) {
            existingByEmail.setGoogleSub(googleUser.sub());
            if (isBlank(existingByEmail.getAvatarUrl()) && !isBlank(googleUser.picture())) {
                existingByEmail.setAvatarUrl(googleUser.picture());
            }
            User saved = userRepository.save(existingByEmail);
            return buildAuthResponse(saved);
        }

        String displayName = !isBlank(googleUser.name()) ? googleUser.name().trim() : emailLocalPart(email);
        if (displayName.length() > 150) {
            displayName = displayName.substring(0, 150);
        }

        User created = userRepository.save(User.builder()
                .fullName(displayName)
                .email(email)
                .passwordHash(null)
                .provider(AuthProvider.GOOGLE)
                .googleSub(googleUser.sub())
                .avatarUrl(normalizeBlank(googleUser.picture()))
                .preferredLanguage(BookLanguage.FR)
                .role(UserRole.USER)
                .build());
        return buildAuthResponse(created);
    }

    @Transactional(readOnly = true)
    public UserProfileDto getCurrentUser(String email) {
        String normalizedEmail = normalizeEmail(email);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toProfileDto(user);
    }

    private AuthResponse buildAuthResponse(User user) {
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, TOKEN_TYPE_BEARER, jwtService.getExpirationMs(), toProfileDto(user));
    }

    static UserProfileDto toProfileDto(User user) {
        return new UserProfileDto(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getPhone(),
                user.getCity(),
                user.getAvatarUrl(),
                user.getPreferredLanguage(),
                user.getRole(),
                user.getCreatedAt()
        );
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static String emailLocalPart(String email) {
        int atIndex = email.indexOf('@');
        return atIndex > 0 ? email.substring(0, atIndex) : email;
    }
}
