package com.atulyam.pg.terms;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TermsAcceptanceRepository extends JpaRepository<TermsAcceptance, Long> {
    boolean existsByUserIdAndTermsVersionId(Long userId, Long termsVersionId);
    Optional<TermsAcceptance> findByUserIdAndTermsVersionId(Long userId, Long termsVersionId);
}
