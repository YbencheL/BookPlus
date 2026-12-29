package com.livremoiplus.controller;

import com.livremoiplus.dto.BookDetailDto;
import com.livremoiplus.dto.BookSummaryDto;
import com.livremoiplus.dto.CreateBookRequest;
import com.livremoiplus.dto.PagedResponse;
import com.livremoiplus.dto.UpdateBookRequest;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.service.BookService;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Books", description = "Public book catalog search/detail and admin book management")
public class BookController {

    private final BookService bookService;

    @GetMapping("/books")
    @Operation(summary = "Search and filter active books with pagination and sorting")
    public PagedResponse<BookSummaryDto> searchBooks(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) List<BookLanguage> languages,
            @RequestParam(required = false) List<BookFormat> formats,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String categorySlug,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) Boolean inStockOnly,
            @RequestParam(defaultValue = "newest") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return bookService.searchBooks(
                q, languages, formats, categoryId, categorySlug, minPrice, maxPrice, inStockOnly, sort, page, size
        );
    }

    @GetMapping("/books/{id}")
    @Operation(summary = "Get active book details and IRL gallery images by ID")
    public BookDetailDto getBookById(@PathVariable Long id) {
        return bookService.getBookById(id);
    }

    @GetMapping("/books/isbn/{isbn}")
    @Operation(summary = "Get active book details by ISBN-10 or ISBN-13")
    public BookDetailDto getBookByIsbn(@PathVariable String isbn) {
        return bookService.getBookByIsbn(isbn);
    }

    @PostMapping("/admin/books")
    @Operation(summary = "Create a book manually")
    public ResponseEntity<BookDetailDto> createBook(@Valid @RequestBody CreateBookRequest request) {
        BookDetailDto created = bookService.createBook(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/admin/books/{id}")
    @Operation(summary = "Update an active book")
    public BookDetailDto updateBook(@PathVariable Long id, @Valid @RequestBody UpdateBookRequest request) {
        return bookService.updateBook(id, request);
    }

    @DeleteMapping("/admin/books/{id}")
    @Operation(summary = "Soft delete an active book")
    public ResponseEntity<Void> softDeleteBook(@PathVariable Long id) {
        bookService.softDeleteBook(id);
        return ResponseEntity.noContent().build();
    }
}
