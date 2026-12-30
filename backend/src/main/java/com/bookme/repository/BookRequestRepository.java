package com.bookme.repository;

import com.bookme.entity.BookRequest;
import com.bookme.entity.BookRequestStatus;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookRequestRepository extends JpaRepository<BookRequest, Long> {

    List<BookRequest> findAllByOrderByCreatedAtDesc();

    List<BookRequest> findAllByStatusOrderByCreatedAtDesc(BookRequestStatus status);
}
