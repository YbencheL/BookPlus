package com.bookme.repository;

import com.bookme.entity.ReadingList;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReadingListRepository extends JpaRepository<ReadingList, Long> {

    List<ReadingList> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<ReadingList> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndNameIgnoreCase(Long userId, String name);
}
