package com.bookme.repository;

import com.bookme.entity.Book;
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

    boolean existsByOpenLibraryKey(String openLibraryKey);

    long countByDeletedAtIsNull();

    long countByDeletedAtIsNullAndStockQuantityLessThanEqual(int threshold);

    java.util.List<Book> findByDeletedAtIsNullAndStockQuantityLessThanEqualOrderByStockQuantityAscTitleAsc(int threshold);

    long countByLanguageAndDeletedAtIsNull(com.bookme.entity.BookLanguage language);

    @Query("""
            SELECT COUNT(DISTINCT b.id)
            FROM Book b
            JOIN b.categories c
            WHERE b.deletedAt IS NULL
              AND c.slug = :slug
              AND b.language = :language
            """)
    long countActiveByCategorySlugAndLanguage(@Param("slug") String slug, @Param("language") com.bookme.entity.BookLanguage language);

    @Query("""
            SELECT COUNT(DISTINCT b.id)
            FROM Book b
            JOIN b.categories c
            WHERE b.deletedAt IS NULL
              AND c.slug = :slug
            """)
    long countActiveByCategorySlug(@Param("slug") String slug);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query(value = """
            UPDATE books
            SET deleted_at = :now,
                updated_at = :now
            WHERE deleted_at IS NULL
              AND (
                  title ~* :spamPattern
                  OR (cover_image_url IS NULL AND open_library_key IS NOT NULL)
                  OR (BTRIM(cover_image_url) = '' AND open_library_key IS NOT NULL)
                  OR (language IN ('EN', 'FR') AND title ~ :cjkPattern)
                  OR (open_library_key IS NOT NULL AND NOT EXISTS (
                      SELECT 1
                      FROM book_authors ba
                      JOIN authors a ON a.id = ba.author_id
                      WHERE ba.book_id = books.id
                        AND LOWER(BTRIM(a.name)) NOT IN ('', 'unknown author', 'unknown')
                  ))
              )
            """, nativeQuery = true)
    int softDeleteJunkBooks(
            @Param("spamPattern") String spamPattern,
            @Param("cjkPattern") String cjkPattern,
            @Param("now") Instant now
    );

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
