package com.bookme.controller;

import com.bookme.dto.BookSummaryDto;
import com.bookme.dto.CreateReadingListRequest;
import com.bookme.dto.ReadingListDto;
import com.bookme.service.ReadingListService;
import com.bookme.service.ReadingListService.AddBookResult;
import com.bookme.service.ReadingListService.ReadingListExport;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/reading-lists")
@RequiredArgsConstructor
@Tag(name = "Reading Lists", description = "Authenticated customer reading lists / custom shelves")
public class ReadingListController {

    private static final MediaType CSV_UTF8 = MediaType.parseMediaType("text/csv; charset=UTF-8");

    private final ReadingListService readingListService;

    @GetMapping
    @Operation(summary = "List the current user's custom reading lists with books")
    public List<ReadingListDto> getMyLists(Authentication authentication) {
        return readingListService.getMyLists(authentication.getName());
    }

    @PostMapping
    @Operation(summary = "Create a new custom reading list")
    public ResponseEntity<ReadingListDto> createList(
            Authentication authentication,
            @Valid @RequestBody CreateReadingListRequest request
    ) {
        ReadingListDto created = readingListService.createList(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/{listId}")
    @Operation(summary = "Delete one of the current user's reading lists")
    public ResponseEntity<Void> deleteList(
            Authentication authentication,
            @PathVariable Long listId
    ) {
        readingListService.deleteList(authentication.getName(), listId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{listId}/books/{bookId}")
    @Operation(summary = "Add an active book to a reading list (idempotent)")
    public ResponseEntity<BookSummaryDto> addBookToList(
            Authentication authentication,
            @PathVariable Long listId,
            @PathVariable Long bookId
    ) {
        AddBookResult result = readingListService.addBookToList(authentication.getName(), listId, bookId);
        HttpStatus status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(result.book());
    }

    @DeleteMapping("/{listId}/books/{bookId}")
    @Operation(summary = "Remove a book from a reading list (idempotent)")
    public ResponseEntity<Void> removeBookFromList(
            Authentication authentication,
            @PathVariable Long listId,
            @PathVariable Long bookId
    ) {
        readingListService.removeBookFromList(authentication.getName(), listId, bookId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{listId}/export")
    @Operation(summary = "Export a reading list as PDF or CSV")
    public ResponseEntity<byte[]> exportList(
            Authentication authentication,
            @PathVariable Long listId,
            @RequestParam(defaultValue = "csv") String format
    ) {
        ReadingListExport export = readingListService.exportList(authentication.getName(), listId, format);
        String contentDisposition = ContentDisposition.attachment().filename(export.filename()).build().toString();
        MediaType mediaType = "pdf".equals(export.format()) ? MediaType.APPLICATION_PDF : CSV_UTF8;

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, contentDisposition)
                .contentType(mediaType)
                .body(export.content());
    }
}
