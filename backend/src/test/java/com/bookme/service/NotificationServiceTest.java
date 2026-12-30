package com.bookme.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.bookme.dto.NotificationListResponse;
import com.bookme.entity.Book;
import com.bookme.entity.Notification;
import com.bookme.entity.NotificationType;
import com.bookme.entity.StockAlert;
import com.bookme.entity.User;
import com.bookme.exception.ResourceNotFoundException;
import com.bookme.repository.NotificationRepository;
import com.bookme.repository.StockAlertRepository;
import com.bookme.repository.UserRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private StockAlertRepository stockAlertRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private NotificationService notificationService;

    private final User user = User.builder().id(1L).email("amina@bookme.ma").build();

    @Test
    void getNotificationsReturnsUnreadCountAndItems() {
        Notification notification = Notification.builder()
                .id(12L).user(user).title("Order placed").message("Done")
                .type(NotificationType.ORDER).linkUrl("/orders/BM-1")
                .read(false).createdAt(Instant.parse("2026-12-29T12:00:00Z")).build();
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(notificationRepository.countByUserIdAndReadFalse(1L)).thenReturn(1L);
        when(notificationRepository.findTop30ByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(notification));

        NotificationListResponse response = notificationService.getNotifications("Amina@BookMe.ma");

        assertThat(response.unreadCount()).isEqualTo(1L);
        assertThat(response.items()).hasSize(1);
        assertThat(response.items().getFirst().isRead()).isFalse();
        assertThat(response.items().getFirst().type()).isEqualTo(NotificationType.ORDER);
    }

    @Test
    void markReadEnforcesOwnershipAndMarkAllReadDelegates() {
        Notification owned = Notification.builder().id(5L).user(user).read(false).build();
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(notificationRepository.findByIdAndUserId(5L, 1L)).thenReturn(Optional.of(owned));
        when(notificationRepository.findByIdAndUserId(99L, 1L)).thenReturn(Optional.empty());

        notificationService.markRead("amina@bookme.ma", 5L);
        assertThat(owned.getRead()).isTrue();
        verify(notificationRepository).save(owned);

        assertThatThrownBy(() -> notificationService.markRead("amina@bookme.ma", 99L))
                .isInstanceOf(ResourceNotFoundException.class);

        notificationService.markAllRead("amina@bookme.ma");
        verify(notificationRepository).markAllReadForUser(1L);
    }

    @Test
    void notifyRestockedBookMarksPendingAlertsAndNotifiesRegisteredUsersOnly() {
        Book book = Book.builder().id(42L).title("Hyperion").stockQuantity(10).build();
        StockAlert registeredAlert = StockAlert.builder()
                .id(1L).book(book).email("amina@bookme.ma").notified(false).build();
        StockAlert guestAlert = StockAlert.builder()
                .id(2L).book(book).email("guest@example.com").notified(false).build();

        when(stockAlertRepository.findAllByBookIdAndNotifiedFalse(42L))
                .thenReturn(List.of(registeredAlert, guestAlert));
        when(userRepository.findByEmailIgnoreCase("amina@bookme.ma")).thenReturn(Optional.of(user));
        when(userRepository.findByEmailIgnoreCase("guest@example.com")).thenReturn(Optional.empty());

        notificationService.notifyRestockedBook(book);

        assertThat(registeredAlert.getNotified()).isTrue();
        assertThat(guestAlert.getNotified()).isTrue();
        verify(stockAlertRepository).saveAll(List.of(registeredAlert, guestAlert));

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository, times(1)).save(captor.capture());
        assertThat(captor.getValue().getType()).isEqualTo(NotificationType.STOCK);
        assertThat(captor.getValue().getLinkUrl()).isEqualTo("/books/42");
        assertThat(captor.getValue().getUser()).isEqualTo(user);
    }
}
