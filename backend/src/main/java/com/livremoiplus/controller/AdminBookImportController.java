package com.livremoiplus.controller;

import com.livremoiplus.dto.BookImportResponse;
import com.livremoiplus.dto.ImportBookByIsbnRequest;
import com.livremoiplus.service.BookImportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/books")
@RequiredArgsConstructor
@Tag(name = "Admin Book Import", description = "Import book metadata by ISBN from external libraries")
public class AdminBookImportController {

    private final BookImportService bookImportService;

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
