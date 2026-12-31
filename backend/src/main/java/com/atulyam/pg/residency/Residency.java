package com.atulyam.pg.residency;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "residencies")
@Getter
@Setter
public class Residency {
    public enum Status { ACTIVE, VACATED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "room_type_id", nullable = false)
    private Long roomTypeId;

    @Column(name = "bed_label", length = 40)
    private String bedLabel;

    @Column(name = "joining_date", nullable = false)
    private LocalDate joiningDate;

    @Column(name = "monthly_rent", nullable = false, precision = 10, scale = 2)
    private BigDecimal monthlyRent;

    @Column(name = "due_day", nullable = false)
    private short dueDay;

    @Column(name = "vacated_date")
    private LocalDate vacatedDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.ACTIVE;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();
}
