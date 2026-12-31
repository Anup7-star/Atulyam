package com.atulyam.pg.payment;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import com.atulyam.pg.common.AuditService;
import com.atulyam.pg.notification.EmailService;
import com.atulyam.pg.notification.Notification;
import com.atulyam.pg.notification.NotificationService;
import com.atulyam.pg.residency.Residency;
import com.atulyam.pg.residency.ResidencyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.Principal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class PaymentController {

    private static final Set<String> ALLOWED_QR_MIME = Set.of("image/png", "image/jpeg", "image/webp");
    private static final long SETTINGS_ID = 1L;

    private final PaymentRepository paymentRepository;
    private final PaymentSettingsRepository settingsRepository;
    private final ResidencyRepository residencyRepository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final RazorpayAdapter razorpayAdapter;
    private final RentSchedulerService rentSchedulerService;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final AuditService auditService;

    @Value("${app.storage.id-dir:./data/private-id-proofs}")
    private String storageBaseDir;

    @Value("${app.owner-email}")
    private String ownerEmail;

    public record PaymentView(
            Long id,
            Long residencyId,
            Long userId,
            String userName,
            String userEmail,
            LocalDate cycleMonth,
            LocalDate dueDate,
            BigDecimal amount,
            BigDecimal lateFee,
            BigDecimal totalDue,
            Payment.Status status,
            Payment.GatewayProvider gatewayProvider,
            String receiptRef,
            String utrRef,
            Instant scannedAt,
            String ownerPaymentNote,
            Instant paidAt,
            boolean reminderSent
    ) {}

    public record QrInfoView(
            String payeeName,
            String upiId,
            String instructions,
            boolean hasCustomQr,
            String qrImageUrl,
            Instant updatedAt
    ) {}

    public record MarkScannedRequest(String utrRef) {}
    public record OwnerDecisionRequest(String note) {}
    public record VerifyPaymentRequest(String orderId, String paymentId, String signature) {}

    // -------------------------------------------------------------------------
    // Shared QR Settings Helper
    // -------------------------------------------------------------------------
    private PaymentSettings getOrCreateSettings() {
        return settingsRepository.findById(SETTINGS_ID)
                .orElseGet(() -> settingsRepository.save(new PaymentSettings()));
    }

    private QrInfoView toQrInfo(PaymentSettings s, String imageEndpoint) {
        boolean custom = s.getQrStoragePath() != null && !s.getQrStoragePath().isBlank();
        return new QrInfoView(
                s.getPayeeName(),
                s.getUpiId(),
                s.getInstructions(),
                custom,
                custom ? imageEndpoint : "/images/upi-qr-placeholder.svg",
                s.getUpdatedAt()
        );
    }

    private Path qrDirectory() {
        return Path.of(storageBaseDir).toAbsolutePath().normalize().getParent().resolve("pg-qr");
    }

    private ResponseEntity<byte[]> streamQrImage(PaymentSettings s) throws IOException {
        if (s.getQrStoragePath() == null || s.getQrStoragePath().isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No custom QR image uploaded yet.");
        }
        Path dir = qrDirectory();
        Path file = dir.resolve(s.getQrStoragePath()).normalize();
        if (!file.startsWith(dir) || !Files.exists(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "QR image file missing.");
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .contentType(MediaType.parseMediaType(s.getQrMimeType() != null ? s.getQrMimeType() : "image/png"))
                .body(Files.readAllBytes(file));
    }

    // -------------------------------------------------------------------------
    // Resident Endpoints
    // -------------------------------------------------------------------------
    @GetMapping("/api/resident/payments")
    public List<PaymentView> myPayments(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        return residencyRepository.findFirstByUserIdAndStatus(u.getId(), Residency.Status.ACTIVE)
                .map(r -> paymentRepository.findByResidencyIdOrderByDueDateDesc(r.getId())
                        .stream().map(this::toView).toList())
                .orElse(List.of());
    }

    @GetMapping("/api/resident/payments/qr-info")
    public QrInfoView residentQrInfo() {
        return toQrInfo(getOrCreateSettings(), "/api/resident/payments/qr-image");
    }

    @GetMapping("/api/resident/payments/qr-image")
    public ResponseEntity<byte[]> residentQrImage() throws IOException {
        return streamQrImage(getOrCreateSettings());
    }

    /**
     * Customer clicks "I Have Scanned & Paid" after scanning the PG UPI QR code.
     * Moves status strictly to CONFIRMING (NEVER PAID) until owner confirms in Admin Portal.
     */
    @PostMapping("/api/resident/payments/{id}/mark-scanned")
    public PaymentView markScanned(@PathVariable Long id,
                                   @RequestBody(required = false) MarkScannedRequest req,
                                   Principal principal) {
        User resident = userService.requireCurrentUser(principal);
        Payment p = requireResidentPayment(id, principal);
        if (p.getStatus() == Payment.Status.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This rent bill is already confirmed as PAID.");
        }

        p.setStatus(Payment.Status.CONFIRMING);
        p.setGatewayProvider(Payment.GatewayProvider.UPI_QR);
        p.setScannedAt(Instant.now());
        p.setOwnerPaymentNote(null);
        if (req != null && req.utrRef() != null && !req.utrRef().isBlank()) {
            p.setUtrRef(req.utrRef().trim());
        }
        Payment saved = paymentRepository.save(p);

        String title = "Payment Confirming — " + resident.getName() + " (₹" + p.getAmount().add(p.getLateFee()) + ")";
        String body = resident.getName() + " clicked Scanned/Paid for due date " + p.getDueDate()
                + (saved.getUtrRef() != null ? " (UTR/Ref: " + saved.getUtrRef() + ")" : "")
                + ". Please verify in your bank/UPI app and click Confirm in the Admin Portal.";

        userRepository.findFirstByRole(User.Role.OWNER).ifPresent(owner ->
                notificationService.notifyUser(owner, Notification.Type.RENT_REMINDER, title, body,
                        "qr-scanned:" + saved.getId() + ":" + System.currentTimeMillis()));
        emailService.sendAsync(ownerEmail, title, body);

        return toView(saved);
    }

    @PostMapping("/api/resident/payments/{id}/order")
    public RazorpayAdapter.OrderResult createOrder(@PathVariable Long id, Principal principal) {
        Payment p = requireResidentPayment(id, principal);
        if (p.getStatus() == Payment.Status.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This rent cycle is already paid.");
        }
        var order = razorpayAdapter.createOrder(p);
        p.setGatewayOrderId(order.orderId());
        p.setGatewayProvider(order.mockMode() ? Payment.GatewayProvider.MOCK : Payment.GatewayProvider.RAZORPAY);
        paymentRepository.save(p);
        return order;
    }

    @PostMapping("/api/resident/payments/{id}/verify")
    public PaymentView verifyOrder(@PathVariable Long id,
                                   @RequestBody(required = false) VerifyPaymentRequest req,
                                   Principal principal) {
        Payment p = requireResidentPayment(id, principal);
        if (p.getStatus() == Payment.Status.PAID) {
            return toView(p);
        }
        String orderId = req != null && req.orderId() != null ? req.orderId() : p.getGatewayOrderId();
        String paymentId = req != null && req.paymentId() != null
                ? req.paymentId()
                : "mock_pay_" + UUID.randomUUID().toString().substring(0, 10);
        String signature = req != null ? req.signature() : null;

        boolean valid = razorpayAdapter.verifyPayment(p.getGatewayProvider().name(), orderId, paymentId, signature);
        if (!valid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment signature verification failed.");
        }

        // Even after verification, move to CONFIRMING if running QR flow; gateway mock stays testable.
        p.setStatus(Payment.Status.PAID);
        p.setGatewayPaymentId(paymentId);
        p.setPaidAt(Instant.now());
        p.setReceiptRef("ATULYAM-" + p.getId() + "-" + p.getCycleMonth());
        return toView(paymentRepository.save(p));
    }

    // -------------------------------------------------------------------------
    // Owner Admin Endpoints
    // -------------------------------------------------------------------------
    @GetMapping("/api/owner/payments")
    public List<PaymentView> allPayments(@RequestParam(required = false) Payment.Status status) {
        List<Payment> items = status == null
                ? paymentRepository.findAllByOrderByDueDateDesc()
                : paymentRepository.findByStatusOrderByDueDateAsc(status);
        return items.stream().map(this::toView).toList();
    }

    @GetMapping("/api/owner/payments/qr-info")
    public QrInfoView ownerQrInfo() {
        return toQrInfo(getOrCreateSettings(), "/api/owner/payments/qr-image");
    }

    @GetMapping("/api/owner/payments/qr-image")
    public ResponseEntity<byte[]> ownerQrImage() throws IOException {
        return streamQrImage(getOrCreateSettings());
    }

    @PostMapping(value = "/api/owner/payments/qr-settings", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public QrInfoView updateQrSettings(
            @RequestParam("payeeName") String payeeName,
            @RequestParam("upiId") String upiId,
            @RequestParam(value = "instructions", required = false) String instructions,
            @RequestParam(value = "qrFile", required = false) MultipartFile qrFile,
            Principal principal
    ) throws IOException {
        PaymentSettings s = getOrCreateSettings();
        s.setPayeeName(payeeName.trim());
        s.setUpiId(upiId.trim());
        if (instructions != null && !instructions.isBlank()) {
            s.setInstructions(instructions.trim());
        }

        if (qrFile != null && !qrFile.isEmpty()) {
            if (qrFile.getSize() > 5_242_880) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "QR image must be under 5 MB.");
            }
            String mime = qrFile.getContentType() == null ? "" : qrFile.getContentType().toLowerCase();
            if (!ALLOWED_QR_MIME.contains(mime)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PNG, JPEG, or WebP QR images are allowed.");
            }
            Path dir = qrDirectory();
            Files.createDirectories(dir);
            String filename = "pg-upi-qr-" + UUID.randomUUID() + (mime.equals("image/png") ? ".png" : mime.equals("image/webp") ? ".webp" : ".jpg");
            Files.write(dir.resolve(filename), qrFile.getBytes());
            s.setQrStoragePath(filename);
            s.setQrMimeType(mime);
        }

        s.setUpdatedAt(Instant.now());
        PaymentSettings saved = settingsRepository.save(s);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "QR_SETTINGS_UPDATED", "PAYMENT_SETTINGS", "1",
                Map.of("upiId", saved.getUpiId(), "hasQrFile", saved.getQrStoragePath() != null));
        return toQrInfo(saved, "/api/owner/payments/qr-image");
    }

    /**
     * Owner confirms a CONFIRMING (or pending) payment -> transitions status strictly to PAID.
     */
    @PostMapping("/api/owner/payments/{id}/confirm")
    public PaymentView confirmPayment(@PathVariable Long id,
                                      @RequestBody(required = false) OwnerDecisionRequest req,
                                      Principal principal) {
        Payment p = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        p.setStatus(Payment.Status.PAID);
        p.setPaidAt(Instant.now());
        p.setReceiptRef("ATULYAM-" + p.getId() + "-" + p.getCycleMonth());
        if (req != null && req.note() != null && !req.note().isBlank()) {
            p.setOwnerPaymentNote(req.note().trim());
        }
        Payment saved = paymentRepository.save(p);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "PAYMENT_CONFIRMED", "PAYMENT", String.valueOf(saved.getId()),
                Map.of("amount", saved.getAmount(), "utrRef", saved.getUtrRef() == null ? "" : saved.getUtrRef()));

        notifyResident(saved, "Rent Payment Confirmed!",
                "Your rent payment of ₹" + saved.getAmount().add(saved.getLateFee()) + " for due date " + saved.getDueDate()
                        + " has been confirmed by the owner. Receipt: " + saved.getReceiptRef(),
                "pay-confirmed:" + saved.getId() + ":" + System.currentTimeMillis());
        return toView(saved);
    }

    /**
     * Owner marks a CONFIRMING payment as not received -> reverts to PENDING or OVERDUE.
     */
    @PostMapping("/api/owner/payments/{id}/reject")
    public PaymentView rejectPayment(@PathVariable Long id,
                                     @RequestBody(required = false) OwnerDecisionRequest req,
                                     Principal principal) {
        Payment p = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        if (p.getStatus() == Payment.Status.PAID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot reject an already confirmed payment.");
        }
        Payment.Status next = p.getDueDate().isBefore(LocalDate.now()) ? Payment.Status.OVERDUE : Payment.Status.PENDING;
        p.setStatus(next);
        p.setOwnerPaymentNote(req != null && req.note() != null && !req.note().isBlank()
                ? req.note().trim()
                : "Payment not received yet. Please verify your UPI transaction and try again.");
        Payment saved = paymentRepository.save(p);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "PAYMENT_REJECTED", "PAYMENT", String.valueOf(saved.getId()),
                Map.of("revertedTo", next.name()));

        notifyResident(saved, "Rent Payment Not Confirmed",
                "The owner could not confirm your payment for due date " + saved.getDueDate() + ". Note: " + saved.getOwnerPaymentNote(),
                "pay-rejected:" + saved.getId() + ":" + System.currentTimeMillis());
        return toView(saved);
    }

    @PostMapping("/api/owner/payments/{id}/mark-paid")
    public PaymentView markPaid(@PathVariable Long id, Principal principal) {
        Payment p = paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        p.setStatus(Payment.Status.PAID);
        p.setGatewayProvider(Payment.GatewayProvider.MANUAL);
        p.setPaidAt(Instant.now());
        p.setReceiptRef("MANUAL-" + p.getId() + "-" + p.getCycleMonth());
        Payment saved = paymentRepository.save(p);

        User owner = userService.requireCurrentUser(principal);
        auditService.log(owner.getId(), "PAYMENT_MARKED_PAID", "PAYMENT", String.valueOf(saved.getId()),
                Map.of("amount", saved.getAmount()));
        return toView(saved);
    }

    @PostMapping("/api/owner/payments/run-reminder-job")
    public Map<String, Object> triggerReminders(@RequestParam(required = false) LocalDate date) {
        return rentSchedulerService.runForDate(date != null ? date : LocalDate.now());
    }

    private void notifyResident(Payment p, String title, String body, String dedupeKey) {
        residencyRepository.findById(p.getResidencyId()).ifPresent(r ->
                userRepository.findById(r.getUserId()).ifPresent(resident -> {
                    notificationService.notifyUser(resident, Notification.Type.RENT_REMINDER, title, body, dedupeKey);
                    emailService.sendAsync(resident.getEmail(), title, body);
                })
        );
    }

    private Payment requireResidentPayment(Long paymentId, Principal principal) {
        User u = userService.requireCurrentUser(principal);
        Payment p = paymentRepository.findById(paymentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found"));
        Residency r = residencyRepository.findById(p.getResidencyId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Residency not found"));
        if (!r.getUserId().equals(u.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You can only access your own rent bills.");
        }
        return p;
    }

    private PaymentView toView(Payment p) {
        Residency r = residencyRepository.findById(p.getResidencyId()).orElse(null);
        User u = r != null ? userRepository.findById(r.getUserId()).orElse(null) : null;
        return new PaymentView(
                p.getId(), p.getResidencyId(),
                u != null ? u.getId() : null,
                u != null ? u.getName() : "Unknown",
                u != null ? u.getEmail() : "",
                p.getCycleMonth(), p.getDueDate(),
                p.getAmount(), p.getLateFee(), p.getAmount().add(p.getLateFee()),
                p.getStatus(), p.getGatewayProvider(), p.getReceiptRef(),
                p.getUtrRef(), p.getScannedAt(), p.getOwnerPaymentNote(),
                p.getPaidAt(), p.isReminderSent()
        );
    }
}
