package com.bookme.service;

import com.bookme.dto.BookRequestDto;
import com.bookme.dto.SubmitBookRequest;
import com.bookme.entity.BookRequest;
import com.bookme.entity.BookRequestStatus;
import com.bookme.entity.User;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRequestRepository;
import com.bookme.repository.UserRepository;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BookRequestService {

    private final BookRequestRepository bookRequestRepository;
    private final UserRepository userRepository;
    private final RealtimeEventService realtimeEventService;

    @Transactional
    public BookRequestDto submitRequest(SubmitBookRequest request, String userEmail) {
        User user = null;
        if (userEmail != null && !userEmail.isBlank()) {
            String normalizedUserEmail = userEmail.trim().toLowerCase(Locale.ROOT);
            user = userRepository.findByEmailIgnoreCase(normalizedUserEmail).orElse(null);
        }

        String normalizedEmail = normalizeBlank(request.email());
        if (normalizedEmail != null) {
            normalizedEmail = normalizedEmail.toLowerCase(Locale.ROOT);
        }

        BookRequest saved = bookRequestRepository.save(BookRequest.builder()
                .user(user)
                .title(request.title().trim())
                .author(normalizeBlank(request.author()))
                .isbn(normalizeBlank(request.isbn()))
                .language(normalizeBlank(request.language()))
                .notes(normalizeBlank(request.notes()))
                .email(normalizedEmail)
                .status(BookRequestStatus.PENDING)
                .build());

        BookRequestDto dto = toDto(saved);
        realtimeEventService.publishAdminEvent("request_created", dto);
        return dto;
    }

    @Transactional(readOnly = true)
    public List<BookRequestDto> getRequests(BookRequestStatus status) {
        List<BookRequest> requests = status != null
                ? bookRequestRepository.findAllByStatusOrderByCreatedAtDesc(status)
                : bookRequestRepository.findAllByOrderByCreatedAtDesc();
        return requests.stream()
                .map(BookRequestService::toDto)
                .toList();
    }

    @Transactional
    public BookRequestDto updateStatus(Long id, BookRequestStatus status) {
        BookRequest existing = bookRequestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Book request not found with id: " + id));
        existing.setStatus(status);
        return toDto(bookRequestRepository.save(existing));
    }

    private static BookRequestDto toDto(BookRequest entity) {
        return new BookRequestDto(
                entity.getId(),
                entity.getUser() != null ? entity.getUser().getId() : null,
                entity.getTitle(),
                entity.getAuthor(),
                entity.getIsbn(),
                entity.getLanguage(),
                entity.getNotes(),
                entity.getEmail(),
                entity.getStatus(),
                entity.getCreatedAt()
        );
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
