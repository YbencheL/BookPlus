package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.bookme.dto.BookRequestDto;
import com.bookme.dto.SubmitBookRequest;
import com.bookme.entity.BookRequest;
import com.bookme.entity.BookRequestStatus;
import com.bookme.entity.User;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRequestRepository;
import com.bookme.repository.UserRepository;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class BookRequestServiceTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Mock
    private BookRequestRepository bookRequestRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private RealtimeEventService realtimeEventService;

    @InjectMocks
    private BookRequestService bookRequestService;

    @Test
    void submitRequestSupportsAnonymousAndNormalizesFields() {
        when(bookRequestRepository.save(any(BookRequest.class))).thenAnswer(inv -> {
            BookRequest entity = inv.getArgument(0);
            entity.setId(15L);
            entity.setCreatedAt(Instant.parse("2026-12-29T18:00:00Z"));
            return entity;
        });

        BookRequestDto result = bookRequestService.submitRequest(
                new SubmitBookRequest("  Clean Architecture  ", "  ", "9780134494166", " EN ", "", "Reader@Example.COM"),
                null
        );

        verifyNoInteractions(userRepository);
        assertThat(result.id()).isEqualTo(15L);
        assertThat(result.userId()).isNull();
        assertThat(result.title()).isEqualTo("Clean Architecture");
        assertThat(result.author()).isNull();
        assertThat(result.isbn()).isEqualTo("9780134494166");
        assertThat(result.language()).isEqualTo("EN");
        assertThat(result.notes()).isNull();
        assertThat(result.email()).isEqualTo("reader@example.com");
        assertThat(result.status()).isEqualTo(BookRequestStatus.PENDING);
        verify(realtimeEventService).publishAdminEvent(eq("request_created"), eq(result));
    }

    @Test
    void submitRequestLinksAuthenticatedUserWhenPresent() {
        User user = User.builder().id(7L).email("salma@bookme.ma").build();
        when(userRepository.findByEmailIgnoreCase("salma@bookme.ma")).thenReturn(Optional.of(user));
        when(bookRequestRepository.save(any(BookRequest.class))).thenAnswer(inv -> {
            BookRequest entity = inv.getArgument(0);
            entity.setId(16L);
            return entity;
        });

        BookRequestDto result = bookRequestService.submitRequest(
                new SubmitBookRequest("Sapiens", "Yuval Noah Harari", null, "EN", "Hardcover preferred", null),
                "Salma@BookMe.ma"
        );

        assertThat(result.userId()).isEqualTo(7L);
        assertThat(result.status()).isEqualTo(BookRequestStatus.PENDING);
        verify(realtimeEventService).publishAdminEvent(eq("request_created"), eq(result));
    }

    @Test
    void getRequestsAndUpdateStatusWorkAndReturn404WhenMissing() {
        BookRequest pending = BookRequest.builder()
                .id(1L).title("Book A").status(BookRequestStatus.PENDING)
                .createdAt(Instant.parse("2026-12-29T10:00:00Z")).build();
        BookRequest imported = BookRequest.builder()
                .id(2L).title("Book B").status(BookRequestStatus.IMPORTED)
                .createdAt(Instant.parse("2026-12-28T10:00:00Z")).build();

        when(bookRequestRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(pending, imported));
        when(bookRequestRepository.findAllByStatusOrderByCreatedAtDesc(BookRequestStatus.PENDING))
                .thenReturn(List.of(pending));

        assertThat(bookRequestService.getRequests(null)).hasSize(2);
        assertThat(bookRequestService.getRequests(BookRequestStatus.PENDING))
                .extracting(BookRequestDto::title)
                .containsExactly("Book A");

        when(bookRequestRepository.findById(1L)).thenReturn(Optional.of(pending));
        when(bookRequestRepository.save(any(BookRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        BookRequestDto updated = bookRequestService.updateStatus(1L, BookRequestStatus.IMPORTED);
        assertThat(updated.status()).isEqualTo(BookRequestStatus.IMPORTED);

        ArgumentCaptor<BookRequest> captor = ArgumentCaptor.forClass(BookRequest.class);
        verify(bookRequestRepository).save(captor.capture());
        assertThat(captor.getValue().getStatus()).isEqualTo(BookRequestStatus.IMPORTED);

        when(bookRequestRepository.findById(999L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> bookRequestService.updateStatus(999L, BookRequestStatus.REJECTED))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @ParameterizedTest
    @ValueSource(strings = {"plain", "user@domain", "user@domain.c", "   ", "bad email@example.com"})
    void submitBookRequestRejectsInvalidEmails(String email) {
        SubmitBookRequest payload = new SubmitBookRequest("Dune", null, null, null, null, email);
        assertThat(validator.validate(payload))
                .extracting(v -> v.getPropertyPath().toString())
                .contains("email");
    }

    @Test
    void submitBookRequestAcceptsNullEmptyOrValidEmail() {
        assertThat(validator.validate(new SubmitBookRequest("Dune", null, null, null, null, null))).isEmpty();
        assertThat(validator.validate(new SubmitBookRequest("Dune", null, null, null, null, ""))).isEmpty();
        assertThat(validator.validate(new SubmitBookRequest("Dune", null, null, null, null, "reader@bookme.ma")))
                .isEmpty();
    }
}
