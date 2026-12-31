package com.atulyam.pg.document;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface IdDocumentRepository extends JpaRepository<IdDocument, Long> {
    List<IdDocument> findByUserIdOrderByUploadedAtDesc(Long userId);
    List<IdDocument> findAllByOrderByUploadedAtDesc();
    long countByVerificationStatus(IdDocument.VerificationStatus status);
}
