package com.livremoiplus.repository;

import com.livremoiplus.entity.Book;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookRepository extends JpaRepository<Book, Long>, JpaSpecificationExecutor<Book> {

    Optional<Book> findByIsbn13(String isbn13);

    Optional<Book> findByIsbn10(String isbn10);

    Optional<Book> findByIdAndDeletedAtIsNull(Long id);

    Optional<Book> findByIsbn13AndDeletedAtIsNull(String isbn13);

    Optional<Book> findByIsbn10AndDeletedAtIsNull(String isbn10);

    boolean existsByIsbn13(String isbn13);

    boolean existsByIsbn10(String isbn10);

    @Modifying(clearAutomatically = false, flushAutomatically = true)
    @Query("""
            UPDATE Book b
            SET b.stockQuantity = b.stockQuantity - :qty,
                b.updatedAt = :now
            WHERE b.id = :bookId
              AND b.deletedAt IS NULL
              AND b.stockQuantity >= :qty
            """)
    int decrementStockIfAvailable(@Param("bookId") Long bookId, @Param("qty") int qty, @Param("now") Instant now);
}
