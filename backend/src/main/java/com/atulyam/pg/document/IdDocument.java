package com.atulyam.pg.document;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "id_documents")
@Getter
@Setter
public class IdDocument {
    public enum DocType { AADHAAR, PAN, PASSPORT, COLLEGE_ID }
    public enum VerificationStatus { PENDING, VERIFIED, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "doc_type", nullable = false, length = 30)
    private DocType docType;

    @Column(name = "masked_number", length = 40)
    private String maskedNumber;

    @Column(name = "storage_path", nullable = false, unique = true, length = 255)
    private String storagePath;

    @Column(name = "encryption_iv", nullable = false, length = 64)
    private String encryptionIv;

    @Column(name = "mime_type", nullable = false, length = 100)
    private String mimeType;

    @Column(name = "sha256_hash", nullable = false, length = 64)
    private String sha256Hash;

    @Enumerated(EnumType.STRING)
    @Column(name = "verification_status", nullable = false, length = 20)
    private VerificationStatus verificationStatus = VerificationStatus.PENDING;

    @Column(name = "owner_note", columnDefinition = "text")
    private String ownerNote;

    @Column(name = "ai_flag_note", length = 255)
    private String aiFlagNote;

    @Column(name = "verified_by")
    private Long verifiedBy;

    @Column(name = "uploaded_at", nullable = false)
    private Instant uploadedAt = Instant.now();

    @Column(name = "verified_at")
    private Instant verifiedAt;
}
