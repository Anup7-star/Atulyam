package com.atulyam.pg.visit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VisitRequestRepository extends JpaRepository<VisitRequest, Long> {
    List<VisitRequest> findAllByOrderByCreatedAtDesc();
}
