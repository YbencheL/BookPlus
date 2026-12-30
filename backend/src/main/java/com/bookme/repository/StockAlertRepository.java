package com.bookme.repository;

import com.bookme.entity.StockAlert;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StockAlertRepository extends JpaRepository<StockAlert, Long> {

    Optional<StockAlert> findByBookIdAndEmailIgnoreCase(Long bookId, String email);

    List<StockAlert> findAllByBookIdAndNotifiedFalse(Long bookId);
}
