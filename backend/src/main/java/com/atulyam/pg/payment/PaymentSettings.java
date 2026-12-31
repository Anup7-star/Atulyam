package com.atulyam.pg.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "pg_payment_settings")
@Getter
@Setter
public class PaymentSettings {
    @Id
    private Long id = 1L;

    @Column(name = "payee_name", nullable = false, length = 150)
    private String payeeName = "Atulyam PG";

    @Column(name = "upi_id", nullable = false, length = 120)
    private String upiId = "atulyampg@upi";

    @Column(nullable = false, columnDefinition = "text")
    private String instructions = "Scan this QR code with any UPI app, pay the exact rent amount, then click \"I Have Scanned & Paid\". Payment will only be confirmed once the owner clicks Confirm in the Admin Portal.";

    @Column(name = "qr_storage_path", length = 255)
    private String qrStoragePath;

    @Column(name = "qr_mime_type", length = 100)
    private String qrMimeType;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();
}
