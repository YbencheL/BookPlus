package com.bookme.service;

import com.bookme.dto.AdminAnalyticsDto;
import com.bookme.dto.LowStockBookDto;
import com.bookme.entity.OrderStatus;
import com.bookme.repository.BookRepository;
import com.bookme.repository.OrderRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminAnalyticsService {

    private final OrderRepository orderRepository;
    private final BookRepository bookRepository;

    @Transactional(readOnly = true)
    public AdminAnalyticsDto getAnalytics(int lowStockThreshold) {
        int safeThreshold = Math.max(lowStockThreshold, 0);
        long totalOrders = orderRepository.count();
        long pendingOrders = orderRepository.countByStatus(OrderStatus.PENDING);
        BigDecimal revenue = orderRepository.sumTotalExcludingStatus(OrderStatus.CANCELLED);
        BigDecimal normalizedRevenue = (revenue != null ? revenue : BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);
        long activeBooks = bookRepository.countByDeletedAtIsNull();
        long lowStockCount = bookRepository.countByDeletedAtIsNullAndStockQuantityLessThanEqual(safeThreshold);
        List<LowStockBookDto> lowStockBooks = bookRepository
                .findByDeletedAtIsNullAndStockQuantityLessThanEqualOrderByStockQuantityAscTitleAsc(safeThreshold)
                .stream()
                .map(book -> new LowStockBookDto(
                        book.getId(),
                        book.getTitle(),
                        book.getIsbn13(),
                        book.getStockQuantity(),
                        book.getPriceMad(),
                        book.getCoverImageUrl()
                ))
                .toList();

        return new AdminAnalyticsDto(
                totalOrders,
                pendingOrders,
                normalizedRevenue,
                activeBooks,
                lowStockCount,
                lowStockBooks
        );
    }
}
