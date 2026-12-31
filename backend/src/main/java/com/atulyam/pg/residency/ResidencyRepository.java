package com.atulyam.pg.residency;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ResidencyRepository extends JpaRepository<Residency, Long> {
    Optional<Residency> findFirstByUserIdAndStatus(Long userId, Residency.Status status);
    List<Residency> findByStatusOrderByCreatedAtDesc(Residency.Status status);
    List<Residency> findAllByOrderByCreatedAtDesc();
}
