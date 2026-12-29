package com.livremoiplus.repository;

import com.livremoiplus.dto.AuthorFacetDto;
import com.livremoiplus.entity.Author;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AuthorRepository extends JpaRepository<Author, Long> {

    Optional<Author> findFirstByNameIgnoreCase(String name);

    @Query("""
            SELECT new com.livremoiplus.dto.AuthorFacetDto(a.id, a.name, COUNT(DISTINCT b.id))
            FROM Book b
            JOIN b.authors a
            WHERE b.deletedAt IS NULL
            GROUP BY a.id, a.name
            ORDER BY COUNT(DISTINCT b.id) DESC, a.name ASC
            """)
    List<AuthorFacetDto> findTopAuthorFacets(Pageable pageable);

    @Query("""
            SELECT new com.livremoiplus.dto.AuthorFacetDto(a.id, a.name, COUNT(DISTINCT b.id))
            FROM Book b
            JOIN b.authors a
            WHERE b.deletedAt IS NULL
              AND LOWER(a.name) LIKE :pattern ESCAPE '\\'
            GROUP BY a.id, a.name
            ORDER BY COUNT(DISTINCT b.id) DESC, a.name ASC
            """)
    List<AuthorFacetDto> findAuthorFacetsByNamePattern(@Param("pattern") String pattern, Pageable pageable);
}
