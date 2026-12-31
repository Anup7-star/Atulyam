package com.atulyam.pg.payment;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByResidencyIdOrderByDueDateDesc(Long residencyId);
    List<Payment> findAllByOrderByDueDateDesc();
    List<Payment> findByStatusOrderByDueDateAsc(Payment.Status status);
    Optional<Payment> findByResidencyIdAndCycleMonth(Long residencyId, LocalDate cycleMonth);
    List<Payment> findByStatusAndDueDateAndReminderSentFalse(Payment.Status status, LocalDate dueDate);
    List<Payment> findByStatusAndDueDateBefore(Payment.Status status, LocalDate cutoffDate);
    long countByStatus(Payment.Status status);
}
