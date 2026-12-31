package com.atulyam.pg.notification;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;
    private final NotificationRepository notificationRepository;
    private final UserService userService;

    @GetMapping
    public Map<String, Object> list(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        List<Notification> items = notificationService.listForUser(u.getId());
        return Map.of(
                "unreadCount", notificationService.unreadCount(u.getId()),
                "items", items
        );
    }

    @PatchMapping("/{id}/read")
    public Notification markRead(@PathVariable Long id, Principal principal) {
        User u = userService.requireCurrentUser(principal);
        Notification n = notificationRepository.findById(id)
                .filter(item -> item.getUserId().equals(u.getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        n.setRead(true);
        return notificationRepository.save(n);
    }
}
