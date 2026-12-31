package com.atulyam.pg.terms;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TermsVersionRepository extends JpaRepository<TermsVersion, Long> {
    Optional<TermsVersion> findFirstByCurrentTrue();
    Optional<TermsVersion> findByVersion(String version);
}
