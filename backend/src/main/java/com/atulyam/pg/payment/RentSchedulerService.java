package com.atulyam.pg.payment;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.notification.EmailService;
import com.atulyam.pg.notification.Notification;
import com.atulyam.pg.notification.NotificationService;
import com.atulyam.pg.residency.Residency;
import com.atulyam.pg.residency.ResidencyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class RentSchedulerService {

    private final ResidencyRepository residencyRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;

    @Value("${app.rent.late-fee-flat:0}")
    private BigDecimal lateFeeFlat;

    @Value("${app.owner-email}")
    private String ownerEmail;

    @Transactional
    public Payment ensureBillForMonth(Residency residency, YearMonth month) {
        LocalDate cycleMonth = month.atDay(1);
        return paymentRepository.findByResidencyIdAndCycleMonth(residency.getId(), cycleMonth)
                .orElseGet(() -> {
                    Payment p = new Payment();
                    p.setResidencyId(residency.getId());
                    p.setCycleMonth(cycleMonth);
                    p.setDueDate(RentDateCalculator.dueDateForMonth(month, residency.getDueDay()));
                    p.setAmount(residency.getMonthlyRent());
                    p.setLateFee(BigDecimal.ZERO);
                    p.setStatus(Payment.Status.PENDING);
                    p.setGatewayProvider(Payment.GatewayProvider.MOCK);
                    return paymentRepository.save(p);
                });
    }

    @Scheduled(cron = "${app.rent.reminder-cron:0 0 9 * * *}", zone = "${app.rent.reminder-zone:Asia/Kolkata}")
    @Transactional
    public void scheduledDailyRun() {
        Map<String, Object> summary = runForDate(LocalDate.now());
        log.info("Daily rent reminder job completed: {}", summary);
    }

    @Transactional
    public Map<String, Object> runForDate(LocalDate today) {
        int billsCreated = 0;
        List<Residency> active = residencyRepository.findByStatusOrderByCreatedAtDesc(Residency.Status.ACTIVE);
        YearMonth currentMonth = YearMonth.from(today);
        YearMonth nextMonth = currentMonth.plusMonths(1);

        for (Residency r : active) {
            if (paymentRepository.findByResidencyIdAndCycleMonth(r.getId(), currentMonth.atDay(1)).isEmpty()) {
                if (!r.getJoiningDate().isAfter(currentMonth.atEndOfMonth())) {
                    LocalDate due = RentDateCalculator.dueDateForMonth(currentMonth, r.getDueDay());
                    if (!due.isBefore(r.getJoiningDate())) {
                        ensureBillForMonth(r, currentMonth);
                        billsCreated++;
                    }
                }
            }
            if (paymentRepository.findByResidencyIdAndCycleMonth(r.getId(), nextMonth.atDay(1)).isEmpty()) {
                ensureBillForMonth(r, nextMonth);
                billsCreated++;
            }
        }

        // 1-day-prior automatic reminders (FR-16)
        LocalDate tomorrow = today.plusDays(1);
        List<Payment> dueTomorrow = paymentRepository.findByStatusAndDueDateAndReminderSentFalse(Payment.Status.PENDING, tomorrow);
        int remindersSent = 0;
        User owner = userRepository.findByEmailIgnoreCase(ownerEmail)
                .or(() -> userRepository.findFirstByRole(User.Role.OWNER))
                .orElse(null);

        for (Payment p : dueTomorrow) {
            Residency r = residencyRepository.findById(p.getResidencyId()).orElse(null);
            if (r == null) continue;
            User resident = userRepository.findById(r.getUserId()).orElse(null);
            if (resident == null) continue;

            String residentTitle = "Rent Reminder — Due Tomorrow (" + p.getDueDate() + ")";
            String residentBody = "Hi " + resident.getName() + ", your monthly rent of ₹" + p.getAmount()
                    + " for Atulyam PG is due tomorrow (" + p.getDueDate() + "). Please pay via the Resident Dashboard.";
            notificationService.notifyUser(resident, Notification.Type.RENT_REMINDER, residentTitle, residentBody,
                    "rent-rem:" + p.getId() + ":resident:" + resident.getId());
            emailService.sendAsync(resident.getEmail(), residentTitle, residentBody);

            String ownerTitle = "Upcoming Rent Due — " + resident.getName() + " (" + p.getDueDate() + ")";
            String ownerBody = resident.getName() + "'s rent of ₹" + p.getAmount() + " is due tomorrow (" + p.getDueDate() + ").";
            if (owner != null) {
                notificationService.notifyUser(owner, Notification.Type.RENT_REMINDER, ownerTitle, ownerBody,
                        "rent-rem:" + p.getId() + ":owner:" + owner.getId());
            }
            emailService.sendAsync(ownerEmail, ownerTitle, ownerBody);

            p.setReminderSent(true);
            p.setReminderSentAt(Instant.now());
            paymentRepository.save(p);
            remindersSent++;
        }

        // Overdue marking (FR-17)
        List<Payment> overdueList = paymentRepository.findByStatusAndDueDateBefore(Payment.Status.PENDING, today);
        int markedOverdue = 0;
        for (Payment p : overdueList) {
            p.setStatus(Payment.Status.OVERDUE);
            if (lateFeeFlat.compareTo(BigDecimal.ZERO) > 0 && p.getLateFee().compareTo(BigDecimal.ZERO) == 0) {
                p.setLateFee(lateFeeFlat);
            }
            paymentRepository.save(p);

            Residency r = residencyRepository.findById(p.getResidencyId()).orElse(null);
            if (r != null) {
                userRepository.findById(r.getUserId()).ifPresent(resident -> {
                    String title = "Rent Overdue — Due " + p.getDueDate();
                    String body = "Hi " + resident.getName() + ", your rent of ₹" + p.getAmount().add(p.getLateFee())
                            + " was due on " + p.getDueDate() + " and is now marked OVERDUE.";
                    notificationService.notifyUser(resident, Notification.Type.RENT_OVERDUE, title, body,
                            "rent-overdue:" + p.getId() + ":" + resident.getId());
                    emailService.sendAsync(resident.getEmail(), title, body);
                });
            }
            markedOverdue++;
        }

        return Map.of(
                "date", today.toString(),
                "billsCreated", billsCreated,
                "remindersSent", remindersSent,
                "markedOverdue", markedOverdue
        );
    }
}
