package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.entity.Book;
import com.bookme.entity.StockAlert;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.BookRepository;
import com.bookme.repository.StockAlertRepository;
import com.bookme.service.StockAlertService.SubscribeResult;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StockAlertServiceTest {

    @Mock
    private StockAlertRepository stockAlertRepository;

    @Mock
    private BookRepository bookRepository;

    @InjectMocks
    private StockAlertService stockAlertService;

    @Test
    void subscribeCreatesNewAlertAndIsIdempotent() {
        Book book = Book.builder().id(10L).title("Hyperion").stockQuantity(0).build();
        when(bookRepository.findByIdAndDeletedAtIsNull(10L)).thenReturn(Optional.of(book));
        when(stockAlertRepository.findByBookIdAndEmailIgnoreCase(10L, "reader@bookme.ma"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(StockAlert.builder()
                        .id(5L).book(book).email("reader@bookme.ma").notified(true).build()));

        SubscribeResult first = stockAlertService.subscribe(10L, " Reader@BookMe.ma ");
        assertThat(first.created()).isTrue();
        assertThat(first.response().bookId()).isEqualTo(10L);
        assertThat(first.response().email()).isEqualTo("reader@bookme.ma");
        assertThat(first.response().subscribed()).isTrue();

        ArgumentCaptor<StockAlert> captor = ArgumentCaptor.forClass(StockAlert.class);
        verify(stockAlertRepository).save(captor.capture());
        assertThat(captor.getValue().getNotified()).isFalse();

        SubscribeResult second = stockAlertService.subscribe(10L, "reader@bookme.ma");
        assertThat(second.created()).isFalse();
        assertThat(second.response().subscribed()).isTrue();
    }

    @Test
    void subscribeRejectsMissingOrSoftDeletedBook() {
        when(bookRepository.findByIdAndDeletedAtIsNull(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> stockAlertService.subscribe(99L, "reader@bookme.ma"))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
