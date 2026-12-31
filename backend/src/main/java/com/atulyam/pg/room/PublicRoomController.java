package com.atulyam.pg.room;

import com.atulyam.pg.common.PgProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicRoomController {

    private final RoomTypeRepository roomTypeRepository;
    private final PgProperties pgProperties;

    public record RoomView(
            Long id,
            String slug,
            String name,
            String description,
            BigDecimal monthlyPrice,
            BigDecimal securityDeposit,
            Integer totalBeds,
            Integer availableBeds,
            boolean available,
            List<String> amenities,
            List<String> imageUrls
    ) {
        public static RoomView of(RoomType r) {
            return new RoomView(
                    r.getId(), r.getSlug(), r.getName(), r.getDescription(),
                    r.getMonthlyPrice(), r.getSecurityDeposit(),
                    r.getTotalBeds(), r.getAvailableBeds(),
                    r.getAvailableBeds() > 0,
                    r.getAmenities(), r.getImageUrls()
            );
        }
    }

    @GetMapping("/rooms")
    public List<RoomView> rooms() {
        return roomTypeRepository.findByActiveTrueOrderBySlugAsc()
                .stream()
                .map(RoomView::of)
                .toList();
    }

    @GetMapping("/pg-info")
    public PgProperties pgInfo() {
        return pgProperties;
    }
}
