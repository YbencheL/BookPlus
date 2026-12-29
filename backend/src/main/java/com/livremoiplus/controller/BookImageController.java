package com.livremoiplus.controller;

import com.livremoiplus.dto.BookImageDto;
import com.livremoiplus.entity.BookImageType;
import com.livremoiplus.service.BookImageService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/admin/books")
@RequiredArgsConstructor
@Tag(name = "Admin Book Gallery", description = "Upload and delete IRL gallery photos for books")
public class BookImageController {

    private final BookImageService bookImageService;

    @PostMapping(value = "/{bookId}/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Upload an IRL gallery image for a book")
    public ResponseEntity<BookImageDto> uploadImage(
            @PathVariable Long bookId,
            @RequestPart("file") MultipartFile file,
            @RequestParam("imageType") BookImageType imageType,
            @RequestParam(value = "displayOrder", defaultValue = "0") int displayOrder
    ) {
        BookImageDto created = bookImageService.uploadImage(bookId, file, imageType, displayOrder);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @DeleteMapping("/images/{imageId}")
    @Operation(summary = "Delete a book gallery image")
    public ResponseEntity<Void> deleteImage(@PathVariable Long imageId) {
        bookImageService.deleteImage(imageId);
        return ResponseEntity.noContent().build();
    }
}
