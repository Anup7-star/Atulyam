package com.atulyam.pg.visit;

import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.notification.Notification;
import com.atulyam.pg.notification.NotificationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class VisitController {

    private final VisitRequestRepository repository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    public record CreateVisitRequest(
            @NotBlank String name,
            @NotBlank String phone,
            @Email String email,
            Long preferredRoomTypeId,
            @NotNull @FutureOrPresent LocalDate preferredDate,
            String preferredSlot,
            String notes
    ) {}

    public record UpdateVisitStatus(@NotNull VisitRequest.Status status) {}

    @PostMapping("/api/public/visit-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public VisitRequest submit(@Valid @RequestBody CreateVisitRequest req) {
        VisitRequest v = new VisitRequest();
        v.setName(req.name().trim());
        v.setPhone(req.phone().trim());
        v.setEmail(req.email());
        v.setPreferredRoomTypeId(req.preferredRoomTypeId());
        v.setPreferredDate(req.preferredDate());
        v.setPreferredSlot(req.preferredSlot());
        v.setNotes(req.notes());
        VisitRequest saved = repository.save(v);

        userRepository.findFirstByRole(com.atulyam.pg.auth.User.Role.OWNER).ifPresent(owner ->
                notificationService.notifyUser(owner, Notification.Type.VISIT,
                        "New Visit Request: " + saved.getName(),
                        saved.getName() + " (" + saved.getPhone() + ") requested a visit on " + saved.getPreferredDate(),
                        "visit:" + saved.getId()));
        return saved;
    }

    @GetMapping("/api/owner/visit-requests")
    public List<VisitRequest> listAll() {
        return repository.findAllByOrderByCreatedAtDesc();
    }

    @PatchMapping("/api/owner/visit-requests/{id}")
    public VisitRequest updateStatus(@PathVariable Long id, @Valid @RequestBody UpdateVisitStatus req) {
        VisitRequest v = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Visit request not found"));
        v.setStatus(req.status());
        return repository.save(v);
    }
}
