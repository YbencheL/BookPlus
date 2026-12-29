package com.livremoiplus.controller;

import com.livremoiplus.dto.CreateAddressRequest;
import com.livremoiplus.dto.UpdateProfileRequest;
import com.livremoiplus.dto.UserAddressDto;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.service.AccountService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/account")
@RequiredArgsConstructor
@Tag(name = "Account", description = "Authenticated customer profile and saved Moroccan addresses")
public class AccountController {

    private final AccountService accountService;

    @PutMapping("/profile")
    @Operation(summary = "Update the current user's profile")
    public UserProfileDto updateProfile(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return accountService.updateProfile(authentication.getName(), request);
    }

    @GetMapping("/addresses")
    @Operation(summary = "List the current user's saved shipping addresses")
    public List<UserAddressDto> getAddresses(Authentication authentication) {
        return accountService.getAddresses(authentication.getName());
    }

    @PostMapping("/addresses")
    @Operation(summary = "Create a new saved shipping address")
    public ResponseEntity<UserAddressDto> addAddress(
            Authentication authentication,
            @Valid @RequestBody CreateAddressRequest request
    ) {
        UserAddressDto created = accountService.addAddress(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/addresses/{id}/default")
    @Operation(summary = "Set a saved address as the default shipping address")
    public UserAddressDto setDefaultAddress(
            Authentication authentication,
            @PathVariable Long id
    ) {
        return accountService.setDefaultAddress(authentication.getName(), id);
    }

    @DeleteMapping("/addresses/{id}")
    @Operation(summary = "Delete a saved shipping address")
    public ResponseEntity<Void> deleteAddress(
            Authentication authentication,
            @PathVariable Long id
    ) {
        accountService.deleteAddress(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }
}
