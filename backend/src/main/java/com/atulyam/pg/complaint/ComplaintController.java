package com.atulyam.pg.complaint;

import com.atulyam.pg.ai.ComplaintAiClassifier;
import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import com.atulyam.pg.notification.Notification;
import com.atulyam.pg.notification.NotificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class ComplaintController {

    private final ComplaintRepository repository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final ComplaintAiClassifier classifier;
    private final NotificationService notificationService;

    public record CreateComplaintRequest(@NotBlank String title, @NotBlank String description) {}
    public record UpdateComplaintRequest(@NotNull Complaint.Status status, String ownerResponse) {}

    public record ComplaintView(
            Long id,
            Long userId,
            String userName,
            String title,
            String description,
            Complaint.Category category,
            Complaint.Urgency urgency,
            Complaint.Status status,
            String ownerResponse,
            boolean aiClassified,
            Instant createdAt,
            Instant updatedAt
    ) {}

    @GetMapping("/api/resident/complaints")
    public List<ComplaintView> myComplaints(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        return repository.findByUserIdOrderByCreatedAtDesc(u.getId())
                .stream()
                .map(c -> toView(c, u))
                .toList();
    }

    @PostMapping("/api/resident/complaints")
    @ResponseStatus(HttpStatus.CREATED)
    public ComplaintView create(@Valid @RequestBody CreateComplaintRequest req, Principal principal) {
        User u = userService.requireCurrentUser(principal);
        var triage = classifier.classify(req.title(), req.description());

        Complaint c = new Complaint();
        c.setUserId(u.getId());
        c.setTitle(req.title().trim());
        c.setDescription(req.description().trim());
        c.setCategory(triage.category());
        c.setUrgency(triage.urgency());
        c.setAiClassified(triage.aiPowered());
        Complaint saved = repository.save(c);

        userRepository.findFirstByRole(User.Role.OWNER).ifPresent(owner ->
                notificationService.notifyUser(owner, Notification.Type.COMPLAINT,
                        "[" + saved.getUrgency() + "] Complaint: " + saved.getTitle(),
                        u.getName() + " reported a " + saved.getCategory() + " issue: " + saved.getDescription(),
                        "complaint:" + saved.getId()));
        return toView(saved, u);
    }

    @GetMapping("/api/owner/complaints")
    public List<ComplaintView> allComplaints() {
        return repository.findAllByOrderByCreatedAtDesc()
                .stream()
                .map(c -> toView(c, userRepository.findById(c.getUserId()).orElse(null)))
                .toList();
    }

    @PatchMapping("/api/owner/complaints/{id}")
    public ComplaintView update(@PathVariable Long id, @Valid @RequestBody UpdateComplaintRequest req) {
        Complaint c = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Complaint not found"));
        c.setStatus(req.status());
        if (req.ownerResponse() != null) {
            c.setOwnerResponse(req.ownerResponse().trim());
        }
        Complaint saved = repository.save(c);

        User resident = userRepository.findById(saved.getUserId()).orElse(null);
        if (resident != null) {
            notificationService.notifyUser(resident, Notification.Type.COMPLAINT,
                    "Complaint Updated: " + saved.getTitle(),
                    "Status is now " + saved.getStatus() + (saved.getOwnerResponse() != null && !saved.getOwnerResponse().isBlank()
                            ? ". Owner note: " + saved.getOwnerResponse() : ""),
                    "complaint-upd:" + saved.getId() + ":" + saved.getStatus() + ":" + System.currentTimeMillis());
        }
        return toView(saved, resident);
    }

    private ComplaintView toView(Complaint c, User u) {
        return new ComplaintView(
                c.getId(), c.getUserId(), u != null ? u.getName() : "Resident",
                c.getTitle(), c.getDescription(), c.getCategory(), c.getUrgency(),
                c.getStatus(), c.getOwnerResponse(), c.isAiClassified(),
                c.getCreatedAt(), c.getUpdatedAt()
        );
    }
}
