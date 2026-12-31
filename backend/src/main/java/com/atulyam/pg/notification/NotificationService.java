package com.atulyam.pg.notification;

import com.atulyam.pg.auth.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository repository;
    private final SimpMessagingTemplate messagingTemplate;

    public Notification notifyUser(User user, Notification.Type type, String title, String body, String dedupeKey) {
        if (dedupeKey != null && repository.existsByDedupeKey(dedupeKey)) {
            return null;
        }
        Notification n = new Notification();
        n.setUserId(user.getId());
        n.setType(type);
        n.setTitle(title);
        n.setBody(body);
        n.setDedupeKey(dedupeKey);
        Notification saved = repository.save(n);
        try {
            messagingTemplate.convertAndSendToUser(user.getEmail(), "/queue/notifications", saved);
        } catch (Exception ex) {
            log.debug("WebSocket push skipped for {}: {}", user.getEmail(), ex.getMessage());
        }
        return saved;
    }

    public List<Notification> listForUser(Long userId) {
        return repository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public long unreadCount(Long userId) {
        return repository.countByUserIdAndReadFalse(userId);
    }
}
