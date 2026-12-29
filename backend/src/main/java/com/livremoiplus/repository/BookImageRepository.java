package com.livremoiplus.repository;

import com.livremoiplus.entity.BookImage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookImageRepository extends JpaRepository<BookImage, Long> {

    List<BookImage> findByBookIdAndIdNotOrderByDisplayOrderAscIdAsc(Long bookId, Long excludedImageId);
}
