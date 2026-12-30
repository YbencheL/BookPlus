package com.bookme.controller;

import com.bookme.dto.BookDetailDto;
import com.bookme.dto.BookSummaryDto;
import com.bookme.dto.CreateBookRequest;
import com.bookme.dto.ExternalBookData;
import com.bookme.dto.PagedResponse;
import com.bookme.dto.QuickUpdateBookRequest;
import com.bookme.dto.UpdateBookRequest;
import com.bookme.entity.BookFormat;
import com.bookme.entity.BookLanguage;
import com.bookme.service.BookService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
@Tag(name = "Books", description = "Public book catalog search/detail, live external search, and admin book management")
public class BookController {

    private final BookService bookService;

    @GetMapping({"/api/v1/books", "/api/books"})
    @Operation(summary = "Search and filter active books with pagination and ranked search")
    public PagedResponse<BookSummaryDto> searchBooks(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) List<BookLanguage> languages,
            @RequestParam(required = false) List<BookFormat> formats,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String categorySlug,
            @RequestParam(required = false) String author,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Boolean inStockOnly,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size
    ) {
        return bookService.searchBooks(
                q, languages, formats, categoryId, categorySlug, author, minPrice, maxPrice, inStockOnly, sort, page, size
        );
    }

    @GetMapping({"/api/v1/books/search-external", "/api/books/search-external"})
    @Operation(summary = "Search Open Library live for books beyond the local catalog")
    public List<ExternalBookData> searchExternalBooks(
            @RequestParam String q,
            @RequestParam(defaultValue = "20") int limit
    ) {
        return bookService.searchExternalBooks(q, limit);
    }

    @GetMapping({"/api/v1/books/{id}", "/api/books/{id}"})
    @Operation(summary = "Get active book details and IRL gallery images by ID")
    public BookDetailDto getBookById(@PathVariable Long id) {
        return bookService.getBookById(id);
    }

    @GetMapping({"/api/v1/books/isbn/{isbn}", "/api/books/isbn/{isbn}"})
    @Operation(summary = "Get active book details by ISBN-10 or ISBN-13")
    public BookDetailDto getBookByIsbn(@PathVariable String isbn) {
        return bookService.getBookByIsbn(isbn);
    }

    @PostMapping("/api/v1/admin/books")
    @Operation(summary = "Create a book manually")
    public ResponseEntity<BookDetailDto> createBook(@Valid @RequestBody CreateBookRequest request) {
        BookDetailDto created = bookService.createBook(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/api/v1/admin/books/{id}")
    @Operation(summary = "Update an active book")
    public BookDetailDto updateBook(@PathVariable Long id, @Valid @RequestBody UpdateBookRequest request) {
        return bookService.updateBook(id, request);
    }

    @PatchMapping("/api/v1/admin/books/{id}/quick-update")
    @Operation(summary = "Quickly update book price and/or stock (triggers back-in-stock notifications on 0 -> >0)")
    public BookDetailDto quickUpdateBook(
            @PathVariable Long id,
            @Valid @RequestBody QuickUpdateBookRequest request
    ) {
        return bookService.quickUpdateBook(id, request);
    }

    @DeleteMapping("/api/v1/admin/books/{id}")
    @Operation(summary = "Soft delete an active book")
    public ResponseEntity<Void> softDeleteBook(@PathVariable Long id) {
        bookService.softDeleteBook(id);
        return ResponseEntity.noContent().build();
    }
}
