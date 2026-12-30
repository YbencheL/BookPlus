package com.bookme.repository;

import com.bookme.entity.ReadingListItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReadingListItemRepository extends JpaRepository<ReadingListItem, Long> {

    List<ReadingListItem> findAllByReadingListIdOrderByAddedAtDesc(Long listId);

    List<ReadingListItem> findAllByReadingListIdInOrderByAddedAtDesc(List<Long> listIds);

    boolean existsByReadingListIdAndBookId(Long listId, Long bookId);

    void deleteByReadingListIdAndBookId(Long listId, Long bookId);
}
