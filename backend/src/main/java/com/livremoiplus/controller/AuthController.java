package com.livremoiplus.controller;

import com.livremoiplus.dto.AuthResponse;
import com.livremoiplus.dto.GoogleLoginRequest;
import com.livremoiplus.dto.LoginRequest;
import com.livremoiplus.dto.RegisterRequest;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@Tag(name = "Authentication", description = "Register, login, Google login, and retrieve current user profile")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/api/v1/auth/register")
    @Operation(summary = "Register a new customer account")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/api/v1/auth/login")
    @Operation(summary = "Authenticate with email and password and receive a JWT")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @PostMapping({"/api/v1/auth/google", "/api/auth/google"})
    @Operation(summary = "Authenticate with a Google ID token and receive a JWT")
    public AuthResponse loginWithGoogle(@Valid @RequestBody GoogleLoginRequest request) {
        return authService.loginWithGoogle(request);
    }

    @GetMapping("/api/v1/auth/me")
    @Operation(summary = "Get the profile of the currently authenticated user")
    public UserProfileDto getCurrentUser(Authentication authentication) {
        return authService.getCurrentUser(authentication.getName());
    }
}
