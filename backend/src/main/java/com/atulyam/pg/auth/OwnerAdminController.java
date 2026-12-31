package com.atulyam.pg.auth;

import com.atulyam.pg.common.AuditService;
import com.atulyam.pg.notification.EmailService;
import com.atulyam.pg.notification.Notification;
import com.atulyam.pg.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/owner")
@RequiredArgsConstructor
public class OwnerAdminController {

    private final UserRepository userRepository;
    private final UserService userService;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final AuditService auditService;

    @GetMapping("/pending")
    public List<AuthController.UserView> pending() {
        return userRepository.findByStatusOrderByCreatedAtDesc(User.Status.PENDING)
                .stream()
                .map(AuthController.UserView::of)
                .toList();
    }

    @GetMapping("/users")
    public List<AuthController.UserView> allUsers(@RequestParam(required = false) User.Status status) {
        List<User> users = status == null
                ? userRepository.findByRoleOrderByCreatedAtDesc(User.Role.CUSTOMER)
                : userRepository.findByStatusOrderByCreatedAtDesc(status);
        return users.stream().map(AuthController.UserView::of).toList();
    }

    @PostMapping("/users/{id}/{action}")
    public AuthController.UserView decide(@PathVariable Long id,
                                          @PathVariable String action,
                                          Principal principal) {
        User.Status status = switch (action.toLowerCase()) {
            case "approve" -> User.Status.APPROVED;
            case "reject" -> User.Status.REJECTED;
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown action");
        };

        User target = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (target.getRole() == User.Role.OWNER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot modify owner status");
        }

        target.setStatus(status);
        User saved = userRepository.save(target);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "USER_" + status.name(), "USER", String.valueOf(saved.getId()),
                Map.of("email", saved.getEmail()));

        String subject = status == User.Status.APPROVED
                ? "Welcome to Atulyam PG — Account Approved"
                : "Atulyam PG — Account Update";
        String body = status == User.Status.APPROVED
                ? "Hi " + saved.getName() + ", your account has been approved by the PG owner. You can now sign in to accept the Terms & Conditions, upload your ID proof, and view your residency details."
                : "Hi " + saved.getName() + ", your account request was declined by the PG owner. Please reach out to the PG directly if you have questions.";

        notificationService.notifyUser(saved, Notification.Type.APPROVAL, subject, body,
                "approval:" + saved.getId() + ":" + status.name());
        emailService.sendAsync(saved.getEmail(), subject, body);

        return AuthController.UserView.of(saved);
    }
}
