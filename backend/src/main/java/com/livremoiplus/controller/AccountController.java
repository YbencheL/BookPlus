package com.livremoiplus.controller;

import com.livremoiplus.dto.CreateAddressRequest;
import com.livremoiplus.dto.UpdateProfileRequest;
import com.livremoiplus.dto.UserAddressDto;
import com.livremoiplus.dto.UserProfileDto;
import com.livremoiplus.service.AccountService;
import com.livremoiplus.service.WishlistService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@Tag(name = "Account", description = "Authenticated customer profile, saved addresses, and favorites export")
public class AccountController {

    private static final MediaType CSV_UTF8 = MediaType.parseMediaType("text/csv; charset=UTF-8");

    private final AccountService accountService;
    private final WishlistService wishlistService;

    @PutMapping("/api/v1/account/profile")
    @Operation(summary = "Update the current user's profile")
    public UserProfileDto updateProfile(
            Authentication authentication,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return accountService.updateProfile(authentication.getName(), request);
    }

    @GetMapping("/api/v1/account/addresses")
    @Operation(summary = "List the current user's saved shipping addresses")
    public List<UserAddressDto> getAddresses(Authentication authentication) {
        return accountService.getAddresses(authentication.getName());
    }

    @PostMapping("/api/v1/account/addresses")
    @Operation(summary = "Create a new saved shipping address")
    public ResponseEntity<UserAddressDto> addAddress(
            Authentication authentication,
            @Valid @RequestBody CreateAddressRequest request
    ) {
        UserAddressDto created = accountService.addAddress(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/api/v1/account/addresses/{id}/default")
    @Operation(summary = "Set a saved address as the default shipping address")
    public UserAddressDto setDefaultAddress(
            Authentication authentication,
            @PathVariable Long id
    ) {
        return accountService.setDefaultAddress(authentication.getName(), id);
    }

    @DeleteMapping("/api/v1/account/addresses/{id}")
    @Operation(summary = "Delete a saved shipping address")
    public ResponseEntity<Void> deleteAddress(
            Authentication authentication,
            @PathVariable Long id
    ) {
        accountService.deleteAddress(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping({"/api/v1/account/favorites/export", "/api/account/favorites/export"})
    @Operation(summary = "Export the current user's active saved favorites as CSV or PDF")
    public ResponseEntity<byte[]> exportFavorites(
            Authentication authentication,
            @RequestParam(defaultValue = "csv") String format
    ) {
        String normalizedFormat = WishlistService.validateExportFormat(format);
        String filename = "livremoiplus-favorites." + normalizedFormat;
        String contentDisposition = ContentDisposition.attachment().filename(filename).build().toString();

        if ("pdf".equals(normalizedFormat)) {
            byte[] pdfBytes = wishlistService.exportFavoritesPdf(authentication.getName());
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, contentDisposition)
                    .contentType(MediaType.APPLICATION_PDF)
                    .body(pdfBytes);
        }

        byte[] csvBytes = wishlistService.exportFavoritesCsv(authentication.getName());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, contentDisposition)
                .contentType(CSV_UTF8)
                .body(csvBytes);
    }
}
