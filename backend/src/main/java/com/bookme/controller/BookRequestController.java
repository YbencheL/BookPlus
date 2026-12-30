package com.bookme.controller;

import com.bookme.dto.BookRequestDto;
import com.bookme.dto.SubmitBookRequest;
import com.bookme.dto.UpdateBookRequestStatusRequest;
import com.bookme.entity.BookRequestStatus;
import com.bookme.service.BookRequestService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Book Requests", description = "Public book requests and admin moderation queue")
public class BookRequestController {

    private final BookRequestService bookRequestService;

    @PostMapping("/book-requests")
    @Operation(summary = "Submit a request for a missing book (public; links authenticated user if present)")
    public ResponseEntity<BookRequestDto> submitRequest(
            @Valid @RequestBody SubmitBookRequest request,
            Authentication authentication
    ) {
        String userEmail = (authentication != null
                && authentication.isAuthenticated()
                && !(authentication instanceof AnonymousAuthenticationToken))
                ? authentication.getName()
                : null;
        BookRequestDto created = bookRequestService.submitRequest(request, userEmail);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping("/admin/book-requests")
    @Operation(summary = "List submitted book requests newest first with optional status filter (admin only)")
    public List<BookRequestDto> getRequests(
            @RequestParam(required = false) BookRequestStatus status
    ) {
        return bookRequestService.getRequests(status);
    }

    @PatchMapping("/admin/book-requests/{id}/status")
    @Operation(summary = "Update the status of a submitted book request (admin only)")
    public BookRequestDto updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateBookRequestStatusRequest request
    ) {
        return bookRequestService.updateStatus(id, request.status());
    }
}
