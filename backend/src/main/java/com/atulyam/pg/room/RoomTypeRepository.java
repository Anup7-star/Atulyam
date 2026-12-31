package com.atulyam.pg.room;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RoomTypeRepository extends JpaRepository<RoomType, Long> {
    List<RoomType> findByActiveTrueOrderByMonthlyPriceAsc();
    List<RoomType> findByActiveTrueOrderBySlugAsc();
    List<RoomType> findAllByOrderByMonthlyPriceAsc();
    Optional<RoomType> findBySlug(String slug);
}
