package com.livremoiplus.service;

import com.livremoiplus.dto.BookImageDto;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookImage;
import com.livremoiplus.entity.BookImageType;
import com.livremoiplus.exception.BadRequestException;
import com.livremoiplus.exception.ResourceNotFoundException;
import com.livremoiplus.repository.BookImageRepository;
import com.livremoiplus.repository.BookRepository;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class BookImageService {

    private final BookRepository bookRepository;
    private final BookImageRepository bookImageRepository;
    private final LocalImageStorageService imageStorageService;
    private final TransactionTemplate transactionTemplate;

    public BookImageDto uploadImage(Long bookId, MultipartFile file, BookImageType imageType, int displayOrder) {
        if (imageType == null) {
            throw new BadRequestException("imageType is required");
        }
        if (displayOrder < 0) {
            throw new BadRequestException("displayOrder must be zero or positive");
        }

        if (bookRepository.findByIdAndDeletedAtIsNull(bookId).isEmpty()) {
            throw new ResourceNotFoundException("Book not found with id: " + bookId);
        }

        String imageUrl = imageStorageService.storeBookImage(file);
        try {
            return transactionTemplate.execute(status -> {
                Book book = bookRepository.findByIdAndDeletedAtIsNull(bookId)
                        .orElseThrow(() -> new ResourceNotFoundException("Book not found with id: " + bookId));

                BookImage saved = bookImageRepository.save(BookImage.builder()
                        .book(book)
                        .imageUrl(imageUrl)
                        .imageType(imageType)
                        .displayOrder(displayOrder)
                        .build());

                if (imageType == BookImageType.FRONT
                        && (book.getCoverImageUrl() == null || book.getCoverImageUrl().isBlank())) {
                    book.setCoverImageUrl(imageUrl);
                    bookRepository.save(book);
                }

                return new BookImageDto(
                        saved.getId(),
                        saved.getImageUrl(),
                        saved.getImageType(),
                        saved.getDisplayOrder()
                );
            });
        } catch (RuntimeException ex) {
            imageStorageService.deleteByPublicUrl(imageUrl);
            throw ex;
        }
    }

    public void deleteImage(Long imageId) {
        String imageUrl = transactionTemplate.execute(status -> {
            BookImage image = bookImageRepository.findById(imageId)
                    .orElseThrow(() -> new ResourceNotFoundException("Book image not found with id: " + imageId));
            String url = image.getImageUrl();
            Book book = image.getBook();
            if (book != null && url.equals(book.getCoverImageUrl())) {
                List<BookImage> remaining = bookImageRepository
                        .findByBookIdAndIdNotOrderByDisplayOrderAscIdAsc(book.getId(), image.getId());
                String nextCoverUrl = remaining.stream()
                        .sorted(Comparator
                                .comparing((BookImage img) -> img.getImageType() == BookImageType.FRONT ? 0 : 1)
                                .thenComparing(BookImage::getDisplayOrder, Comparator.nullsLast(Comparator.naturalOrder()))
                                .thenComparing(BookImage::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                        .map(BookImage::getImageUrl)
                        .findFirst()
                        .orElse(null);
                book.setCoverImageUrl(nextCoverUrl);
                bookRepository.save(book);
            }
            bookImageRepository.delete(image);
            return url;
        });

        imageStorageService.deleteByPublicUrl(imageUrl);
    }
}
