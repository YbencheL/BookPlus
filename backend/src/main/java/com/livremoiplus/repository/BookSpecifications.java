package com.livremoiplus.repository;

import com.livremoiplus.entity.Author;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.Category;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

public final class BookSpecifications {

    private BookSpecifications() {
    }

    public static Specification<Book> filterBooks(
            String q,
            List<BookLanguage> languages,
            List<BookFormat> formats,
            Long categoryId,
            String categorySlug,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStockOnly
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));

            boolean needsDistinct = false;

            if (q != null && !q.isBlank()) {
                String trimmed = q.trim();
                String pattern = "%" + escapeLike(trimmed.toLowerCase(Locale.ROOT)) + "%";
                String strippedIsbn = trimmed.replaceAll("[\\s-]+", "").toUpperCase(Locale.ROOT);

                Join<Book, Author> authorJoin = root.join("authors", JoinType.LEFT);
                needsDistinct = true;

                List<Predicate> searchPredicates = new ArrayList<>();
                searchPredicates.add(cb.like(cb.lower(root.get("title")), pattern, '\\'));
                searchPredicates.add(cb.like(cb.lower(authorJoin.get("name")), pattern, '\\'));
                if (!strippedIsbn.isEmpty()) {
                    String isbnPattern = "%" + escapeLike(strippedIsbn) + "%";
                    searchPredicates.add(cb.like(cb.upper(root.get("isbn13")), isbnPattern, '\\'));
                    searchPredicates.add(cb.like(cb.upper(root.get("isbn10")), isbnPattern, '\\'));
                }
                predicates.add(cb.or(searchPredicates.toArray(Predicate[]::new)));
            }

            if (languages != null && !languages.isEmpty()) {
                predicates.add(root.get("language").in(languages));
            }

            if (formats != null && !formats.isEmpty()) {
                predicates.add(root.get("format").in(formats));
            }

            boolean hasCategorySlug = categorySlug != null && !categorySlug.isBlank();
            if (categoryId != null || hasCategorySlug) {
                Join<Book, Category> categoryJoin = root.join("categories", JoinType.INNER);
                needsDistinct = true;
                if (categoryId != null) {
                    predicates.add(cb.equal(categoryJoin.get("id"), categoryId));
                }
                if (hasCategorySlug) {
                    predicates.add(cb.equal(
                            cb.lower(categoryJoin.get("slug")),
                            categorySlug.trim().toLowerCase(Locale.ROOT)
                    ));
                }
            }

            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("priceMad"), minPrice));
            }

            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("priceMad"), maxPrice));
            }

            if (Boolean.TRUE.equals(inStockOnly)) {
                predicates.add(cb.greaterThan(root.get("stockQuantity"), 0));
            }

            if (needsDistinct && query != null) {
                query.distinct(true);
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }
}
