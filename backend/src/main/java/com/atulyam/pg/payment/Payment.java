package com.atulyam.pg.payment;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "payments")
@Getter
@Setter
public class Payment {
    public enum Status { PENDING, CONFIRMING, PAID, OVERDUE }
    public enum GatewayProvider { UPI_QR, RAZORPAY, MOCK, MANUAL }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "residency_id", nullable = false)
    private Long residencyId;

    @Column(name = "cycle_month", nullable = false)
    private LocalDate cycleMonth;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(name = "late_fee", nullable = false, precision = 10, scale = 2)
    private BigDecimal lateFee = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(name = "gateway_provider", nullable = false, length = 20)
    private GatewayProvider gatewayProvider = GatewayProvider.UPI_QR;

    @Column(name = "gateway_order_id", unique = true, length = 120)
    private String gatewayOrderId;

    @Column(name = "gateway_payment_id", unique = true, length = 120)
    private String gatewayPaymentId;

    @Column(name = "receipt_ref", length = 120)
    private String receiptRef;

    @Column(name = "utr_ref", length = 120)
    private String utrRef;

    @Column(name = "scanned_at")
    private Instant scannedAt;

    @Column(name = "owner_payment_note", columnDefinition = "text")
    private String ownerPaymentNote;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "reminder_sent", nullable = false)
    private boolean reminderSent = false;

    @Column(name = "reminder_sent_at")
    private Instant reminderSentAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
