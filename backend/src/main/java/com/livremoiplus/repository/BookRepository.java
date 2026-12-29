package com.livremoiplus.repository;

import com.livremoiplus.entity.Book;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookRepository extends JpaRepository<Book, Long> {

    Optional<Book> findByIsbn13(String isbn13);

    Optional<Book> findByIsbn10(String isbn10);

    boolean existsByIsbn13(String isbn13);

    boolean existsByIsbn10(String isbn10);
}
