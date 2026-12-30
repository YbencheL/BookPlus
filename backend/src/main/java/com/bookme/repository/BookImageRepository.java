package com.bookme.repository;

import com.bookme.entity.BookImage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookImageRepository extends JpaRepository<BookImage, Long> {

    List<BookImage> findByBookIdAndIdNotOrderByDisplayOrderAscIdAsc(Long bookId, Long excludedImageId);
}
