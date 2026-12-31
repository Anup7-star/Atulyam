package com.atulyam.pg.residency;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import com.atulyam.pg.common.AuditService;
import com.atulyam.pg.payment.RentDateCalculator;
import com.atulyam.pg.payment.RentSchedulerService;
import com.atulyam.pg.room.RoomType;
import com.atulyam.pg.room.RoomTypeRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.Principal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class ResidencyController {

    private final ResidencyRepository residencyRepository;
    private final RoomTypeRepository roomTypeRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final RentSchedulerService rentSchedulerService;
    private final AuditService auditService;

    public record AssignResidencyRequest(
            @NotNull Long userId,
            @NotNull Long roomTypeId,
            String bedLabel,
            @NotNull LocalDate joiningDate,
            BigDecimal monthlyRentOverride
    ) {}

    public record ResidencyView(
            Long id,
            Long userId,
            String userName,
            String userEmail,
            Long roomTypeId,
            String roomTypeName,
            String bedLabel,
            LocalDate joiningDate,
            BigDecimal monthlyRent,
            int dueDay,
            LocalDate nextDueDate,
            Residency.Status status,
            LocalDate vacatedDate
    ) {}

    @GetMapping("/api/resident/residency")
    public ResponseEntityWrapper myResidency(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        return residencyRepository.findFirstByUserIdAndStatus(u.getId(), Residency.Status.ACTIVE)
                .map(r -> new ResponseEntityWrapper(true, toView(r)))
                .orElseGet(() -> new ResponseEntityWrapper(false, null));
    }

    public record ResponseEntityWrapper(boolean assigned, ResidencyView residency) {}

    @GetMapping("/api/owner/residencies")
    public List<ResidencyView> allResidencies() {
        return residencyRepository.findAllByOrderByCreatedAtDesc().stream().map(this::toView).toList();
    }

    @PostMapping("/api/owner/residencies")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ResidencyView assign(@Valid @RequestBody AssignResidencyRequest req, Principal principal) {
        User resident = userRepository.findById(req.userId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        if (resident.getStatus() != User.Status.APPROVED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Approve the customer account before assigning a room.");
        }
        if (residencyRepository.findFirstByUserIdAndStatus(resident.getId(), Residency.Status.ACTIVE).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Resident already has an active room assignment.");
        }
        RoomType room = roomTypeRepository.findById(req.roomTypeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room type not found"));
        if (room.getAvailableBeds() <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No beds available in " + room.getName());
        }

        room.setAvailableBeds(room.getAvailableBeds() - 1);
        roomTypeRepository.save(room);

        Residency r = new Residency();
        r.setUserId(resident.getId());
        r.setRoomTypeId(room.getId());
        r.setBedLabel(req.bedLabel());
        r.setJoiningDate(req.joiningDate());
        r.setMonthlyRent(req.monthlyRentOverride() != null ? req.monthlyRentOverride() : room.getMonthlyPrice());
        r.setDueDay((short) req.joiningDate().getDayOfMonth());
        r.setStatus(Residency.Status.ACTIVE);
        Residency saved = residencyRepository.save(r);

        // Automatically create next monthly cycle bill (e.g., joined 23 Dec -> due 23 Jan)
        LocalDate firstDue = RentDateCalculator.firstUpcomingDueDate(saved.getJoiningDate());
        rentSchedulerService.ensureBillForMonth(saved, YearMonth.from(firstDue));

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "RESIDENCY_ASSIGNED", "RESIDENCY", String.valueOf(saved.getId()),
                Map.of("userId", resident.getId(), "room", room.getName(), "joiningDate", saved.getJoiningDate().toString()));
        return toView(saved);
    }

    @PostMapping("/api/owner/residencies/{id}/vacate")
    @Transactional
    public ResidencyView vacate(@PathVariable Long id, Principal principal) {
        Residency r = residencyRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Residency not found"));
        if (r.getStatus() == Residency.Status.VACATED) {
            return toView(r);
        }
        r.setStatus(Residency.Status.VACATED);
        r.setVacatedDate(LocalDate.now());
        Residency saved = residencyRepository.save(r);

        roomTypeRepository.findById(r.getRoomTypeId()).ifPresent(room -> {
            if (room.getAvailableBeds() < room.getTotalBeds()) {
                room.setAvailableBeds(room.getAvailableBeds() + 1);
                roomTypeRepository.save(room);
            }
        });

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "RESIDENCY_VACATED", "RESIDENCY", String.valueOf(saved.getId()), Map.of());
        return toView(saved);
    }

    private ResidencyView toView(Residency r) {
        User u = userRepository.findById(r.getUserId()).orElse(null);
        RoomType rt = roomTypeRepository.findById(r.getRoomTypeId()).orElse(null);
        LocalDate nextDue = RentDateCalculator.firstUpcomingDueDate(r.getJoiningDate());
        LocalDate today = LocalDate.now();
        if (!nextDue.isAfter(today)) {
            nextDue = RentDateCalculator.dueDateForMonth(YearMonth.from(today), r.getDueDay());
            if (nextDue.isBefore(today)) {
                nextDue = RentDateCalculator.dueDateForMonth(YearMonth.from(today).plusMonths(1), r.getDueDay());
            }
        }
        return new ResidencyView(
                r.getId(), r.getUserId(),
                u != null ? u.getName() : "Unknown",
                u != null ? u.getEmail() : "",
                r.getRoomTypeId(),
                rt != null ? rt.getName() : "Unknown",
                r.getBedLabel(), r.getJoiningDate(), r.getMonthlyRent(),
                r.getDueDay(), nextDue, r.getStatus(), r.getVacatedDate()
        );
    }
}
