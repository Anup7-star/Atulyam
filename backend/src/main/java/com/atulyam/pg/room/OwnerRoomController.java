package com.atulyam.pg.room;

import com.atulyam.pg.ai.KnowledgeIngestionService;
import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserService;
import com.atulyam.pg.common.AuditService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/owner/rooms")
@RequiredArgsConstructor
public class OwnerRoomController {

    private final RoomTypeRepository roomTypeRepository;
    private final UserService userService;
    private final AuditService auditService;
    private final KnowledgeIngestionService knowledgeIngestionService;

    public record RoomUpdateRequest(
            String name,
            String description,
            @DecimalMin("0.0") BigDecimal monthlyPrice,
            @DecimalMin("0.0") BigDecimal securityDeposit,
            @Min(0) Integer totalBeds,
            @Min(0) Integer availableBeds,
            List<String> amenities,
            List<String> imageUrls,
            Boolean active
    ) {}

    public record RoomCreateRequest(
            @NotBlank String slug,
            @NotBlank String name,
            String description,
            @NotNull @DecimalMin("0.0") BigDecimal monthlyPrice,
            @DecimalMin("0.0") BigDecimal securityDeposit,
            @NotNull @Min(0) Integer totalBeds,
            @NotNull @Min(0) Integer availableBeds,
            List<String> amenities,
            List<String> imageUrls
    ) {}

    @GetMapping
    public List<PublicRoomController.RoomView> allRooms() {
        return roomTypeRepository.findByActiveTrueOrderBySlugAsc()
                .stream()
                .map(PublicRoomController.RoomView::of)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PublicRoomController.RoomView create(@Valid @RequestBody RoomCreateRequest req, Principal principal) {
        if (req.availableBeds() > req.totalBeds()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Available beds cannot exceed total beds.");
        }
        if (roomTypeRepository.findBySlug(req.slug().trim().toLowerCase()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Room slug already exists.");
        }
        RoomType r = new RoomType();
        r.setSlug(req.slug().trim().toLowerCase());
        r.setName(req.name().trim());
        r.setDescription(req.description());
        r.setMonthlyPrice(req.monthlyPrice());
        r.setSecurityDeposit(req.securityDeposit() == null ? req.monthlyPrice() : req.securityDeposit());
        r.setTotalBeds(req.totalBeds());
        r.setAvailableBeds(req.availableBeds());
        r.setAmenities(req.amenities() == null ? List.of() : req.amenities());
        r.setImageUrls(req.imageUrls() == null || req.imageUrls().isEmpty() ? List.of("/images/room-double.svg") : req.imageUrls());
        r.setActive(true);
        RoomType saved = roomTypeRepository.save(r);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "ROOM_CREATED", "ROOM_TYPE", String.valueOf(saved.getId()),
                Map.of("name", saved.getName(), "price", saved.getMonthlyPrice()));
        knowledgeIngestionService.reindexSafely();
        return PublicRoomController.RoomView.of(saved);
    }

    @PatchMapping("/{id}")
    public PublicRoomController.RoomView update(@PathVariable Long id,
                                                @Valid @RequestBody RoomUpdateRequest req,
                                                Principal principal) {
        RoomType r = roomTypeRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Room type not found"));

        int nextTotal = req.totalBeds() != null ? req.totalBeds() : r.getTotalBeds();
        int nextAvail = req.availableBeds() != null ? req.availableBeds() : r.getAvailableBeds();
        if (nextAvail > nextTotal) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Available beds cannot exceed total beds.");
        }

        if (req.name() != null && !req.name().isBlank()) r.setName(req.name().trim());
        if (req.description() != null) r.setDescription(req.description());
        if (req.monthlyPrice() != null) r.setMonthlyPrice(req.monthlyPrice());
        if (req.securityDeposit() != null) r.setSecurityDeposit(req.securityDeposit());
        r.setTotalBeds(nextTotal);
        r.setAvailableBeds(nextAvail);
        if (req.amenities() != null) r.setAmenities(req.amenities());
        if (req.imageUrls() != null) r.setImageUrls(req.imageUrls());
        if (req.active() != null) r.setActive(req.active());

        RoomType saved = roomTypeRepository.save(r);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "ROOM_UPDATED", "ROOM_TYPE", String.valueOf(saved.getId()),
                Map.of("price", saved.getMonthlyPrice(), "availableBeds", saved.getAvailableBeds()));
        knowledgeIngestionService.reindexSafely();
        return PublicRoomController.RoomView.of(saved);
    }
}
