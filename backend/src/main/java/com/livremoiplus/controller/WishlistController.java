package com.livremoiplus.controller;

import com.livremoiplus.dto.BookSummaryDto;
import com.livremoiplus.service.WishlistService;
import com.livremoiplus.service.WishlistService.WishlistAddResult;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/wishlist")
@RequiredArgsConstructor
@Tag(name = "Wishlist", description = "Authenticated customer favorites / wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    @GetMapping
    @Operation(summary = "List active books saved in the current user's wishlist")
    public List<BookSummaryDto> getWishlist(Authentication authentication) {
        return wishlistService.getWishlist(authentication.getName());
    }

    @PostMapping("/{bookId}")
    @Operation(summary = "Add an active book to the current user's wishlist (idempotent)")
    public ResponseEntity<BookSummaryDto> addToWishlist(
            Authentication authentication,
            @PathVariable Long bookId
    ) {
        WishlistAddResult result = wishlistService.addToWishlist(authentication.getName(), bookId);
        HttpStatus status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result.book());
    }

    @DeleteMapping("/{bookId}")
    @Operation(summary = "Remove a book from the current user's wishlist (idempotent)")
    public ResponseEntity<Void> removeFromWishlist(
            Authentication authentication,
            @PathVariable Long bookId
    ) {
        wishlistService.removeFromWishlist(authentication.getName(), bookId);
        return ResponseEntity.noContent().build();
    }
}
