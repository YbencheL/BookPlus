package com.bookme.service;

import com.bookme.dto.NotificationDto;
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
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final StockAlertRepository stockAlertRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public NotificationListResponse getNotifications(String userEmail) {
        User user = loadUser(userEmail);
        long unreadCount = notificationRepository.countByUserIdAndReadFalse(user.getId());
        List<NotificationDto> items = notificationRepository
                .findTop30ByUserIdOrderByCreatedAtDesc(user.getId()).stream()
                .map(NotificationService::toDto)
                .toList();
        return new NotificationListResponse(unreadCount, items);
    }

    @Transactional
    public void markRead(String userEmail, Long notificationId) {
        User user = loadUser(userEmail);
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with id: " + notificationId));
        if (!Boolean.TRUE.equals(notification.getRead())) {
            notification.setRead(Boolean.TRUE);
            notificationRepository.save(notification);
        }
    }

    @Transactional
    public void markAllRead(String userEmail) {
        User user = loadUser(userEmail);
        notificationRepository.markAllReadForUser(user.getId());
    }

    @Transactional
    public void emitOrderNotification(User user, String title, String message, String linkUrl) {
        if (user == null) {
            return;
        }
        notificationRepository.save(Notification.builder()
                .user(user)
                .title(truncate(title, 150))
                .message(truncate(message, 500))
                .type(NotificationType.ORDER)
                .linkUrl(truncate(linkUrl, 255))
                .read(Boolean.FALSE)
                .build());
    }

    @Transactional
    public void notifyRestockedBook(Book book) {
        if (book == null || book.getId() == null) {
            return;
        }
        List<StockAlert> pendingAlerts = stockAlertRepository.findAllByBookIdAndNotifiedFalse(book.getId());
        if (pendingAlerts.isEmpty()) {
            return;
        }

        String linkUrl = "/books/" + book.getId();
        String message = truncate("\"" + book.getTitle() + "\" is back in stock and ready to order.", 500);

        for (StockAlert alert : pendingAlerts) {
            alert.setNotified(Boolean.TRUE);
            String email = alert.getEmail() != null ? alert.getEmail().trim().toLowerCase(Locale.ROOT) : "";
            if (!email.isEmpty()) {
                userRepository.findByEmailIgnoreCase(email).ifPresent(user ->
                        notificationRepository.save(Notification.builder()
                                .user(user)
                                .title("Back in stock!")
                                .message(message)
                                .type(NotificationType.STOCK)
                                .linkUrl(linkUrl)
                                .read(Boolean.FALSE)
                                .build()));
            }
        }
        stockAlertRepository.saveAll(pendingAlerts);
    }

    private User loadUser(String userEmail) {
        String normalized = userEmail.trim().toLowerCase(Locale.ROOT);
        return userRepository.findByEmailIgnoreCase(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private static NotificationDto toDto(Notification notification) {
        return new NotificationDto(
                notification.getId(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getType(),
                notification.getLinkUrl(),
                Boolean.TRUE.equals(notification.getRead()),
                notification.getCreatedAt()
        );
    }

    private static String truncate(String value, int maxLength) {
        if (value == null || value.length() <= maxLength) {
            return value;
        }
        return value.substring(0, maxLength);
    }
}
