package com.livremoiplus.controller;

import com.livremoiplus.dto.AuthorFacetDto;
import com.livremoiplus.repository.AuthorRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@Tag(name = "Authors", description = "Public author facet listings ordered by active book count")
public class AuthorController {

    private static final int MAX_LIMIT = 100;

    private final AuthorRepository authorRepository;

    @GetMapping({"/api/v1/authors", "/api/authors"})
    @Operation(summary = "List authors with active book counts ordered by popularity")
    public List<AuthorFacetDto> listAuthors(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "30") int limit
    ) {
        int safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);
        PageRequest pageable = PageRequest.of(0, safeLimit);

        if (q == null || q.isBlank()) {
            return authorRepository.findTopAuthorFacets(pageable);
        }

        String escaped = q.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return authorRepository.findAuthorFacetsByNamePattern("%" + escaped + "%", pageable);
    }
}
