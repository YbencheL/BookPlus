package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.bookme.dto.AdminAnalyticsDto;
import com.bookme.entity.Book;
import com.bookme.entity.OrderStatus;
import com.bookme.repository.BookRepository;
import com.bookme.repository.OrderRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class AdminAnalyticsServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private BookRepository bookRepository;

    @InjectMocks
    private AdminAnalyticsService adminAnalyticsService;

    @Test
    void returnsKpisExcludingCancelledRevenueAndClampsThreshold() {
        Book low = Book.builder()
                .id(7L).title("Dune").isbn13("9780441172719")
                .stockQuantity(0).priceMad(new BigDecimal("149.00"))
                .coverImageUrl("https://covers.openlibrary.org/b/id/1-L.jpg")
                .build();

        when(orderRepository.count()).thenReturn(12L);
        when(orderRepository.countByStatus(OrderStatus.PENDING)).thenReturn(3L);
        when(orderRepository.sumTotalExcludingStatus(OrderStatus.CANCELLED)).thenReturn(new BigDecimal("2450.5"));
        when(bookRepository.countByDeletedAtIsNull()).thenReturn(150L);
        when(bookRepository.countByDeletedAtIsNullAndStockQuantityLessThanEqual(0)).thenReturn(1L);
        when(bookRepository.findByDeletedAtIsNullAndStockQuantityLessThanEqualOrderByStockQuantityAscTitleAsc(0))
                .thenReturn(List.of(low));

        AdminAnalyticsDto dto = adminAnalyticsService.getAnalytics(-3);

        assertThat(dto.totalOrders()).isEqualTo(12L);
        assertThat(dto.pendingOrders()).isEqualTo(3L);
        assertThat(dto.totalRevenueMad()).isEqualByComparingTo("2450.50");
        assertThat(dto.activeBooks()).isEqualTo(150L);
        assertThat(dto.lowStockCount()).isEqualTo(1L);
        assertThat(dto.lowStockBooks()).hasSize(1);
        assertThat(dto.lowStockBooks().getFirst().title()).isEqualTo("Dune");
    }
}
