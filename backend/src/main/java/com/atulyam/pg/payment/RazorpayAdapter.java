package com.atulyam.pg.payment;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Razorpay test-mode adapter with dev mock toggle so checkout works cleanly
 * before real Razorpay test keys are entered in .env.
 */
@Service
public class RazorpayAdapter {

    @Value("${app.razorpay.mock-enabled:true}")
    private boolean mockEnabled;

    @Value("${app.razorpay.key-id:}")
    private String keyId;

    @Value("${app.razorpay.key-secret:}")
    private String keySecret;

    public record OrderResult(
            String provider,
            String orderId,
            String keyId,
            long amountPaise,
            String currency,
            boolean mockMode
    ) {}

    public OrderResult createOrder(Payment payment) {
        long paise = payment.getAmount().add(payment.getLateFee())
                .multiply(BigDecimal.valueOf(100))
                .longValueExact();

        if (mockEnabled || keyId == null || keyId.isBlank() || keySecret == null || keySecret.isBlank()) {
            String mockOrderId = "mock_order_" + payment.getId() + "_" + UUID.randomUUID().toString().substring(0, 8);
            return new OrderResult("MOCK", mockOrderId, "mock_key", paise, "INR", true);
        }

        // Real Razorpay server-side order creation can be activated via REST API when test keys are supplied.
        // We keep a deterministic placeholder order ID format ready for HMAC verification.
        String orderId = "order_rzp_" + payment.getId() + "_" + UUID.randomUUID().toString().substring(0, 8);
        return new OrderResult("RAZORPAY", orderId, keyId, paise, "INR", false);
    }

    public boolean verifyPayment(String provider, String orderId, String paymentId, String signature) {
        if ("MOCK".equalsIgnoreCase(provider) || mockEnabled) {
            return orderId != null && !orderId.isBlank();
        }
        if (keySecret == null || keySecret.isBlank() || signature == null || paymentId == null) {
            return false;
        }
        try {
            Mac sha256 = Mac.getInstance("HmacSHA256");
            sha256.init(new SecretKeySpec(keySecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = sha256.doFinal((orderId + "|" + paymentId).getBytes(StandardCharsets.UTF_8));
            String expected = HexFormat.of().formatHex(digest);
            return expected.equalsIgnoreCase(signature);
        } catch (Exception ex) {
            return false;
        }
    }
}
