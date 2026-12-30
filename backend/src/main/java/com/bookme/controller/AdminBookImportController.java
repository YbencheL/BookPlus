package com.bookme.controller;

import com.bookme.dto.BookImportResponse;
import com.bookme.dto.ImportBookByIsbnRequest;
import com.bookme.dto.IsbnLookupDto;
import com.bookme.service.BookImportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/books")
@RequiredArgsConstructor
@Tag(name = "Admin Book Import", description = "Import book metadata by ISBN from external libraries")
public class AdminBookImportController {

    private final BookImportService bookImportService;

    @GetMapping("/isbn-lookup")
    @Operation(summary = "Preview book metadata by ISBN-10 or ISBN-13 without saving to the database")
    public IsbnLookupDto lookupBookByIsbn(@RequestParam String isbn) {
        return bookImportService.lookupBookByIsbn(isbn);
    }

    @PostMapping("/import-isbn/{isbn}")
    @Operation(summary = "Import a book by ISBN-10 or ISBN-13")
    public ResponseEntity<BookImportResponse> importBookByIsbn(
            @PathVariable String isbn,
            @Valid @RequestBody ImportBookByIsbnRequest request
    ) {
        BookImportResponse response = bookImportService.importBookByIsbn(isbn, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
