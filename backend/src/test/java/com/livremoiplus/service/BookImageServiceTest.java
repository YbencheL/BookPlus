package com.livremoiplus.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.livremoiplus.dto.BookImageDto;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookImage;
import com.livremoiplus.entity.BookImageType;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.exception.InvalidFileException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.BookImageRepository;
import com.livremoiplus.repository.BookRepository;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

@ExtendWith(MockitoExtension.class)
class BookImageServiceTest {

    private static final byte[] PNG_BYTES = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2};
    private static final byte[] JPEG_BYTES = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1, 2};
    private static final byte[] WEBP_BYTES = new byte[]{'R', 'I', 'F', 'F', 0, 0, 0, 0, 'W', 'E', 'B', 'P', 1};

    @TempDir
    Path tempDir;

    @Mock
    private BookRepository bookRepository;

    @Mock
    private BookImageRepository bookImageRepository;

    @Mock
    private TransactionTemplate transactionTemplate;

    private LocalImageStorageService storageService;
    private BookImageService bookImageService;

    @BeforeEach
    void setUp() {
        storageService = new LocalImageStorageService(tempDir.toString());
        bookImageService = new BookImageService(bookRepository, bookImageRepository, storageService, transactionTemplate);
    }

    private void stubTransactionTemplate() {
        when(transactionTemplate.execute(any())).thenAnswer(inv -> {
            TransactionCallback<?> callback = inv.getArgument(0);
            return callback.doInTransaction(null);
        });
    }

    @Test
    void uploadFrontImageStoresFileAndBackfillsCoverImageUrl() {
        stubTransactionTemplate();
        Book book = sampleBook(1L, null);
        MockMultipartFile file = new MockMultipartFile(
                "file", "../../front.png", "image/png", PNG_BYTES
        );

        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(book));
        when(bookImageRepository.save(any(BookImage.class))).thenAnswer(inv -> {
            BookImage img = inv.getArgument(0);
            img.setId(15L);
            return img;
        });

        BookImageDto dto = bookImageService.uploadImage(1L, file, BookImageType.FRONT, 0);

        assertThat(dto.id()).isEqualTo(15L);
        assertThat(dto.imageUrl()).startsWith("/uploads/books/").endsWith(".png");
        assertThat(dto.imageType()).isEqualTo(BookImageType.FRONT);
        assertThat(book.getCoverImageUrl()).isEqualTo(dto.imageUrl());

        String filename = dto.imageUrl().substring("/uploads/books/".length());
        assertThat(Files.exists(tempDir.resolve("books").resolve(filename))).isTrue();
    }

    @Test
    void uploadIrlPhotoDoesNotOverwriteExistingCoverImageUrl() {
        stubTransactionTemplate();
        Book book = sampleBook(1L, "https://covers.openlibrary.org/existing.jpg");
        MockMultipartFile file = new MockMultipartFile(
                "file", "spine.webp", "image/webp", WEBP_BYTES
        );

        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(book));
        when(bookImageRepository.save(any(BookImage.class))).thenAnswer(inv -> inv.getArgument(0));

        BookImageDto dto = bookImageService.uploadImage(1L, file, BookImageType.IRL_PHOTO, 3);

        assertThat(dto.displayOrder()).isEqualTo(3);
        assertThat(book.getCoverImageUrl()).isEqualTo("https://covers.openlibrary.org/existing.jpg");
    }

    @Test
    void uploadRejectsEmptyWrongTypeMismatchedExtensionAndOversizedFiles() {
        when(bookRepository.findByIdAndDeletedAtIsNull(1L)).thenReturn(Optional.of(sampleBook(1L, null)));

        MockMultipartFile emptyFile = new MockMultipartFile("file", "a.jpg", "image/jpeg", new byte[0]);
        assertThatThrownBy(() -> bookImageService.uploadImage(1L, emptyFile, BookImageType.BACK, 1))
                .isInstanceOf(InvalidFileException.class);

        MockMultipartFile pdfFile = new MockMultipartFile("file", "doc.pdf", "application/pdf", new byte[]{1});
        assertThatThrownBy(() -> bookImageService.uploadImage(1L, pdfFile, BookImageType.BACK, 1))
                .isInstanceOf(InvalidFileException.class);

        MockMultipartFile mismatchedFile = new MockMultipartFile("file", "evil.php", "image/jpeg", new byte[]{1});
        assertThatThrownBy(() -> bookImageService.uploadImage(1L, mismatchedFile, BookImageType.BACK, 1))
                .isInstanceOf(InvalidFileException.class);

        byte[] oversized = new byte[5 * 1024 * 1024 + 1];
        oversized[0] = (byte) 0xFF;
        oversized[1] = (byte) 0xD8;
        oversized[2] = (byte) 0xFF;
        MockMultipartFile bigFile = new MockMultipartFile("file", "huge.jpg", "image/jpeg", oversized);
        assertThatThrownBy(() -> bookImageService.uploadImage(1L, bigFile, BookImageType.BACK, 1))
                .isInstanceOf(InvalidFileException.class);

        MockMultipartFile spoofedJpeg = new MockMultipartFile("file", "fake.jpg", "image/jpeg", PNG_BYTES);
        assertThatThrownBy(() -> bookImageService.uploadImage(1L, spoofedJpeg, BookImageType.BACK, 1))
                .isInstanceOf(InvalidFileException.class)
                .hasMessageContaining("does not match");
    }

    @Test
    void uploadThrowsNotFoundForMissingOrSoftDeletedBookWithoutSavingFile() throws Exception {
        when(bookRepository.findByIdAndDeletedAtIsNull(404L)).thenReturn(Optional.empty());
        MockMultipartFile file = new MockMultipartFile("file", "cover.jpg", "image/jpeg", JPEG_BYTES);

        assertThatThrownBy(() -> bookImageService.uploadImage(404L, file, BookImageType.FRONT, 0))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThat(Files.exists(tempDir.resolve("books"))).isFalse();
    }

    @Test
    void deleteImageRemovesDbRowAndLocalFile() throws Exception {
        stubTransactionTemplate();
        Path booksDir = tempDir.resolve("books");
        Files.createDirectories(booksDir);
        Path storedFile = booksDir.resolve("sample.jpg");
        Files.write(storedFile, new byte[]{1, 2, 3});

        BookImage image = BookImage.builder()
                .id(77L)
                .imageUrl("/uploads/books/sample.jpg")
                .imageType(BookImageType.IRL_PHOTO)
                .displayOrder(1)
                .build();
        when(bookImageRepository.findById(77L)).thenReturn(Optional.of(image));

        bookImageService.deleteImage(77L);

        verify(bookImageRepository).delete(image);
        assertThat(Files.exists(storedFile)).isFalse();
    }

    @Test
    void deleteImageIgnoresExternalUrlAndPathTraversal() throws Exception {
        Path outsideFile = tempDir.resolve("secret.txt");
        Files.writeString(outsideFile, "keep me");

        storageService.deleteByPublicUrl("https://covers.openlibrary.org/b/id/1-L.jpg");
        storageService.deleteByPublicUrl("/uploads/books/../secret.txt");
        storageService.deleteByPublicUrl("/uploads/books/missing.jpg");

        assertThat(Files.exists(outsideFile)).isTrue();
    }

    @Test
    void deleteCoverImagePromotesFrontBeforeLowestDisplayOrderAndId() {
        stubTransactionTemplate();
        Book book = sampleBook(1L, "/uploads/books/old-cover.jpg");
        BookImage deletedCover = BookImage.builder()
                .id(10L)
                .book(book)
                .imageUrl("/uploads/books/old-cover.jpg")
                .imageType(BookImageType.FRONT)
                .displayOrder(0)
                .build();
        BookImage irlFirst = BookImage.builder()
                .id(11L)
                .book(book)
                .imageUrl("/uploads/books/irl.jpg")
                .imageType(BookImageType.IRL_PHOTO)
                .displayOrder(0)
                .build();
        BookImage nextFront = BookImage.builder()
                .id(12L)
                .book(book)
                .imageUrl("/uploads/books/front-2.jpg")
                .imageType(BookImageType.FRONT)
                .displayOrder(2)
                .build();

        when(bookImageRepository.findById(10L)).thenReturn(Optional.of(deletedCover));
        when(bookImageRepository.findByBookIdAndIdNotOrderByDisplayOrderAscIdAsc(1L, 10L))
                .thenReturn(List.of(irlFirst, nextFront));

        bookImageService.deleteImage(10L);

        assertThat(book.getCoverImageUrl()).isEqualTo("/uploads/books/front-2.jpg");
        verify(bookRepository).save(book);
        verify(bookImageRepository).delete(deletedCover);
    }

    @Test
    void deleteLastCoverImageClearsCoverImageUrl() {
        stubTransactionTemplate();
        Book book = sampleBook(1L, "/uploads/books/only-cover.jpg");
        BookImage deletedCover = BookImage.builder()
                .id(10L)
                .book(book)
                .imageUrl("/uploads/books/only-cover.jpg")
                .imageType(BookImageType.FRONT)
                .displayOrder(0)
                .build();

        when(bookImageRepository.findById(10L)).thenReturn(Optional.of(deletedCover));
        when(bookImageRepository.findByBookIdAndIdNotOrderByDisplayOrderAscIdAsc(1L, 10L))
                .thenReturn(List.of());

        bookImageService.deleteImage(10L);

        assertThat(book.getCoverImageUrl()).isNull();
        verify(bookRepository).save(book);
        verify(bookImageRepository).delete(deletedCover);
    }

    private static Book sampleBook(Long id, String coverImageUrl) {
        return Book.builder()
                .id(id)
                .title("Test Book")
                .language(BookLanguage.FR)
                .format(BookFormat.PAPERBACK)
                .priceMad(new BigDecimal("99.00"))
                .stockQuantity(5)
                .coverImageUrl(coverImageUrl)
                .build();
    }
}
