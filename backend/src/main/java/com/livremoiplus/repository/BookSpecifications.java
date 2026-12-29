package com.livremoiplus.repository;

import com.livremoiplus.entity.Author;
import com.livremoiplus.entity.Book;
import com.livremoiplus.entity.BookFormat;
import com.livremoiplus.entity.BookLanguage;
import com.livremoiplus.entity.Category;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

public final class BookSpecifications {

    private static final double MIN_TRIGRAM_SIMILARITY = 0.25d;
    private static final int MAX_SEARCH_TOKENS = 10;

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
        return filterBooks(q, languages, formats, categoryId, categorySlug, null, minPrice, maxPrice, inStockOnly, false);
    }

    public static Specification<Book> filterBooks(
            String q,
            List<BookLanguage> languages,
            List<BookFormat> formats,
            Long categoryId,
            String categorySlug,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStockOnly,
            boolean rankByRelevance
    ) {
        return filterBooks(
                q, languages, formats, categoryId, categorySlug, null, minPrice, maxPrice, inStockOnly, rankByRelevance
        );
    }

    public static Specification<Book> filterBooks(
            String q,
            List<BookLanguage> languages,
            List<BookFormat> formats,
            Long categoryId,
            String categorySlug,
            String author,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStockOnly,
            boolean rankByRelevance
    ) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));

            if (q != null && !q.isBlank() && query != null) {
                String trimmed = q.trim();
                String lowerQuery = trimmed.toLowerCase(Locale.ROOT);
                String strippedIsbn = trimmed.replaceAll("[\\s-]+", "").toUpperCase(Locale.ROOT);
                boolean isIsbnChars = !strippedIsbn.isEmpty() && strippedIsbn.matches("^[0-9X]+$");
                boolean isPureIsbn = strippedIsbn.matches("^[0-9]{9,12}[0-9X]$")
                        || strippedIsbn.matches("^[0-9]{13}$");

                List<String> tokens = Arrays.stream(lowerQuery.split("\\s+"))
                        .filter(token -> !token.isEmpty())
                        .distinct()
                        .limit(MAX_SEARCH_TOKENS)
                        .toList();

                List<Predicate> searchBranches = new ArrayList<>();

                if (isIsbnChars) {
                    String isbnPattern = "%" + escapeLike(strippedIsbn) + "%";
                    searchBranches.add(cb.like(cb.upper(root.get("isbn13")), isbnPattern, '\\'));
                    searchBranches.add(cb.like(cb.upper(root.get("isbn10")), isbnPattern, '\\'));
                }

                if (!tokens.isEmpty()) {
                    List<Predicate> tokenPredicates = new ArrayList<>();
                    for (String token : tokens) {
                        String tokenPattern = "%" + escapeLike(token) + "%";
                        Predicate titleMatch = cb.like(cb.lower(root.get("title")), tokenPattern, '\\');
                        Predicate authorMatch = existsAuthorMatching(query, root, cb,
                                authorJoin -> cb.like(cb.lower(authorJoin.get("name")), tokenPattern, '\\'));
                        tokenPredicates.add(cb.or(titleMatch, authorMatch));
                    }
                    searchBranches.add(cb.and(tokenPredicates.toArray(Predicate[]::new)));
                }

                Expression<Double> titleSimilarity = null;
                if (!isPureIsbn) {
                    titleSimilarity = cb.function(
                            "similarity", Double.class, cb.lower(root.get("title")), cb.literal(lowerQuery)
                    );
                    searchBranches.add(cb.greaterThan(titleSimilarity, MIN_TRIGRAM_SIMILARITY));
                    searchBranches.add(existsAuthorMatching(query, root, cb,
                            authorJoin -> cb.greaterThan(
                                    cb.function("similarity", Double.class,
                                            cb.lower(authorJoin.get("name")), cb.literal(lowerQuery)),
                                    MIN_TRIGRAM_SIMILARITY
                            )));
                }

                predicates.add(cb.or(searchBranches.toArray(Predicate[]::new)));

                if (rankByRelevance && isDataQuery(query)) {
                    applyRelevanceOrder(query, root, cb, lowerQuery, strippedIsbn, isIsbnChars, tokens, titleSimilarity);
                }
            }

            if (languages != null && !languages.isEmpty()) {
                predicates.add(root.get("language").in(languages));
            }

            if (formats != null && !formats.isEmpty()) {
                predicates.add(root.get("format").in(formats));
            }

            boolean hasAuthorFilter = author != null && !author.isBlank();
            if (hasAuthorFilter && query != null) {
                String authorPattern = "%" + escapeLike(author.trim().toLowerCase(Locale.ROOT)) + "%";
                predicates.add(existsAuthorMatching(query, root, cb,
                        authorJoin -> cb.like(cb.lower(authorJoin.get("name")), authorPattern, '\\')));
            }

            boolean hasCategorySlug = categorySlug != null && !categorySlug.isBlank();
            if ((categoryId != null || hasCategorySlug) && query != null) {
                Subquery<Integer> categorySubquery = query.subquery(Integer.class);
                Root<Book> subBook = categorySubquery.correlate(root);
                Join<Book, Category> categoryJoin = subBook.join("categories", JoinType.INNER);
                Join<Category, Category> parentJoin = categoryJoin.join("parent", JoinType.LEFT);
                List<Predicate> categoryPredicates = new ArrayList<>();
                if (categoryId != null) {
                    categoryPredicates.add(cb.or(
                            cb.equal(categoryJoin.get("id"), categoryId),
                            cb.equal(parentJoin.get("id"), categoryId)
                    ));
                }
                if (hasCategorySlug) {
                    String normalizedSlug = categorySlug.trim().toLowerCase(Locale.ROOT);
                    categoryPredicates.add(cb.or(
                            cb.equal(cb.lower(categoryJoin.get("slug")), normalizedSlug),
                            cb.equal(cb.lower(parentJoin.get("slug")), normalizedSlug)
                    ));
                }
                categorySubquery.select(cb.literal(1)).where(cb.and(categoryPredicates.toArray(Predicate[]::new)));
                predicates.add(cb.exists(categorySubquery));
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

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private static void applyRelevanceOrder(
            CriteriaQuery<?> query,
            Root<Book> root,
            CriteriaBuilder cb,
            String lowerQuery,
            String strippedIsbn,
            boolean isIsbnChars,
            List<String> tokens,
            Expression<Double> titleSimilarity
    ) {
        String escapedFull = escapeLike(lowerQuery);
        CriteriaBuilder.Case<Integer> rankCase = cb.selectCase();

        if (isIsbnChars) {
            Predicate exactIsbn = cb.or(
                    cb.equal(cb.upper(root.get("isbn13")), strippedIsbn),
                    cb.equal(cb.upper(root.get("isbn10")), strippedIsbn)
            );
            rankCase.when(exactIsbn, 0);
        }

        Predicate exactTitle = cb.equal(cb.lower(root.get("title")), lowerQuery);
        Predicate prefixTitle = cb.like(cb.lower(root.get("title")), escapedFull + "%", '\\');
        Predicate phraseInTitle = cb.like(cb.lower(root.get("title")), "%" + escapedFull + "%", '\\');
        Predicate containsTitle = tokens.size() > 1
                ? cb.or(phraseInTitle, cb.and(tokens.stream()
                        .map(token -> cb.like(cb.lower(root.get("title")), "%" + escapeLike(token) + "%", '\\'))
                        .toArray(Predicate[]::new)))
                : phraseInTitle;

        Predicate authorContains = existsAuthorMatching(query, root, cb, authorJoin -> {
            Predicate phrase = cb.like(cb.lower(authorJoin.get("name")), "%" + escapedFull + "%", '\\');
            if (tokens.size() > 1) {
                Predicate allTokens = cb.and(tokens.stream()
                        .map(token -> cb.like(cb.lower(authorJoin.get("name")), "%" + escapeLike(token) + "%", '\\'))
                        .toArray(Predicate[]::new));
                return cb.or(phrase, allTokens);
            }
            return phrase;
        });

        Expression<Integer> rankExpression = rankCase
                .when(exactTitle, 1)
                .when(prefixTitle, 2)
                .when(containsTitle, 3)
                .when(authorContains, 4)
                .otherwise(5);

        if (titleSimilarity != null) {
            query.orderBy(
                    cb.asc(rankExpression),
                    cb.desc(titleSimilarity),
                    cb.desc(root.get("createdAt")),
                    cb.desc(root.get("id"))
            );
        } else {
            query.orderBy(
                    cb.asc(rankExpression),
                    cb.desc(root.get("createdAt")),
                    cb.desc(root.get("id"))
            );
        }
    }

    private static Predicate existsAuthorMatching(
            CriteriaQuery<?> query,
            Root<Book> root,
            CriteriaBuilder cb,
            java.util.function.Function<Join<Book, Author>, Predicate> condition
    ) {
        Subquery<Integer> authorSubquery = query.subquery(Integer.class);
        Root<Book> subBook = authorSubquery.correlate(root);
        Join<Book, Author> authorJoin = subBook.join("authors", JoinType.INNER);
        authorSubquery.select(cb.literal(1)).where(condition.apply(authorJoin));
        return cb.exists(authorSubquery);
    }

    private static boolean isDataQuery(CriteriaQuery<?> query) {
        Class<?> resultType = query.getResultType();
        return resultType != Long.class && resultType != long.class;
    }

    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
    }
}
