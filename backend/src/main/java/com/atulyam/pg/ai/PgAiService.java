package com.atulyam.pg.ai;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.common.PgProperties;
import com.atulyam.pg.complaint.ComplaintRepository;
import com.atulyam.pg.payment.Payment;
import com.atulyam.pg.payment.PaymentRepository;
import com.atulyam.pg.residency.Residency;
import com.atulyam.pg.residency.ResidencyRepository;
import com.atulyam.pg.room.RoomType;
import com.atulyam.pg.room.RoomTypeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
@Slf4j
public class PgAiService {

    private final KnowledgeIngestionService knowledgeIngestionService;
    private final RoomTypeRepository roomTypeRepository;
    private final ResidencyRepository residencyRepository;
    private final PaymentRepository paymentRepository;
    private final ComplaintRepository complaintRepository;
    private final PgProperties pgProperties;
    private final ObjectProvider<ChatModel> chatModelProvider;

    @Value("${app.ai.provider:fallback}")
    private String provider;

    public record AiReply(String answer, String providerUsed, List<String> suggestions) {}

    public AiReply answerPublic(String message) {
        String context = knowledgeIngestionService.retrieveRelevantContext(message, 4);
        ChatModel model = chatModelProvider.getIfAvailable();

        if (model != null) {
            try {
                String prompt = """
                        You are the helpful assistant for %s (a Paying Guest residence in India).
                        Answer strictly using the PG information below. If something is not listed, politely ask the user to contact the owner (%s).
                        Never invent prices, policies, or personal resident data.
                        Keep answers concise and friendly.

                        PG INFORMATION:
                        %s

                        VISITOR QUESTION:
                        %s
                        """.formatted(pgProperties.name(), pgProperties.phone(), context, message);
                String reply = model.call(prompt);
                if (reply != null && !reply.isBlank()) {
                    return new AiReply(reply.trim(), provider, defaultPublicSuggestions());
                }
            } catch (Exception ex) {
                log.warn("LLM call failed, falling back to live-DB responder: {}", ex.getMessage());
            }
        }

        return new AiReply(fallbackPublicAnswer(message), "live-db-fallback", defaultPublicSuggestions());
    }

    /**
     * Strictly tenant-isolated (NFR-04): resident data is fetched server-side ONLY for the authenticated user.
     */
    public AiReply answerResident(User resident, String message) {
        String personalSummary = buildResidentScopedSummary(resident);
        String q = message.toLowerCase(Locale.ROOT);

        // Privacy safety: answer personal rent/payment/complaint status directly without sending PII to cloud free-tier LLM.
        if (containsAny(q, "rent", "due", "pay", "payment", "overdue", "bill", "complaint", "status", "room")) {
            return new AiReply(personalSummary, "resident-scoped-tool",
                    List.of("What are the quiet hours?", "How do I pay rent?", "What is the notice period?"));
        }

        return answerPublic(message);
    }

    public List<RoomType> recommendRooms(BigDecimal maxBudget, String sharingPreference) {
        return roomTypeRepository.findByActiveTrueOrderByMonthlyPriceAsc()
                .stream()
                .filter(r -> r.getAvailableBeds() > 0)
                .filter(r -> maxBudget == null || r.getMonthlyPrice().compareTo(maxBudget) <= 0)
                .filter(r -> sharingPreference == null || sharingPreference.isBlank()
                        || r.getName().toLowerCase(Locale.ROOT).contains(sharingPreference.toLowerCase(Locale.ROOT)))
                .sorted(Comparator.comparing(RoomType::getMonthlyPrice))
                .toList();
    }

    public List<String> suggestOwnerReplies(String lastResidentMessage) {
        String lower = lastResidentMessage == null ? "" : lastResidentMessage.toLowerCase(Locale.ROOT);
        ChatModel model = chatModelProvider.getIfAvailable();

        if (model != null && !lower.isBlank()) {
            try {
                String prompt = """
                        You are drafting 3 short, polite WhatsApp-style reply options for a PG owner responding to a resident.
                        Do NOT include numbering or explanations — return 3 lines separated by |||.
                        Resident message: %s
                        """.formatted(lastResidentMessage);
                String raw = model.call(prompt);
                if (raw != null && raw.contains("|||")) {
                    return List.of(raw.split("\\|\\|\\|")).stream()
                            .map(String::trim)
                            .filter(s -> !s.isBlank())
                            .limit(3)
                            .toList();
                }
            } catch (Exception ex) {
                log.debug("Smart reply fallback triggered: {}", ex.getMessage());
            }
        }

        if (containsAny(lower, "rent", "due", "pay", "late")) {
            return List.of(
                    "Thanks for letting me know — please share when you plan to complete the payment.",
                    "You can pay directly from the Rent tab on your Resident Dashboard.",
                    "Noted! I've marked a follow-up for your monthly rent cycle."
            );
        }
        if (containsAny(lower, "wifi", "water", "leak", "fan", "light", "ac", "repair")) {
            return List.of(
                    "Thanks for reporting this. I'm assigning maintenance and will update you shortly.",
                    "Could you also log this in the Complaints tab so we can track it cleanly?",
                    "A technician will inspect this today. Please confirm your room availability."
            );
        }
        return List.of(
                "Hi! Thanks for reaching out — I'll check on this and get back to you shortly.",
                "Sure, that works for me. Let me know if you need anything else.",
                "Noted, thank you for the update!"
        );
    }

    private String buildResidentScopedSummary(User resident) {
        StringBuilder sb = new StringBuilder();
        var residencyOpt = residencyRepository.findFirstByUserIdAndStatus(resident.getId(), Residency.Status.ACTIVE);
        if (residencyOpt.isEmpty()) {
            sb.append("Hi ").append(resident.getName())
                    .append(", your account is approved, and the owner hasn't assigned your room and joining date yet.");
        } else {
            Residency r = residencyOpt.get();
            String roomName = roomTypeRepository.findById(r.getRoomTypeId()).map(RoomType::getName).orElse("Assigned Room");
            sb.append("Hi ").append(resident.getName()).append("!\n")
                    .append("• Room: ").append(roomName)
                    .append(r.getBedLabel() != null ? " (Bed " + r.getBedLabel() + ")" : "").append("\n")
                    .append("• Joining date: ").append(r.getJoiningDate())
                    .append(" (monthly due day: ").append(r.getDueDay()).append(")\n")
                    .append("• Monthly rent: ₹").append(r.getMonthlyRent()).append("\n");

            List<Payment> payments = paymentRepository.findByResidencyIdOrderByDueDateDesc(r.getId());
            payments.stream()
                    .filter(p -> p.getStatus() != Payment.Status.PAID)
                    .findFirst()
                    .ifPresentOrElse(
                            p -> sb.append("• Next unpaid bill: ₹").append(p.getAmount().add(p.getLateFee()))
                                    .append(" due on ").append(p.getDueDate())
                                    .append(" (Status: ").append(p.getStatus()).append("). Reminder fires 1 day prior.\n"),
                            () -> sb.append("• Payment status: All generated bills are currently PAID.\n")
                    );
        }

        long openComplaints = complaintRepository.findByUserIdOrderByCreatedAtDesc(resident.getId()).size();
        sb.append("• Your logged complaints: ").append(openComplaints).append(".");
        return sb.toString();
    }

    private String fallbackPublicAnswer(String message) {
        String q = message.toLowerCase(Locale.ROOT);
        if (containsAny(q, "room", "price", "rent", "cost", "bed", "available", "sharing", "single", "double", "triple")) {
            List<RoomType> rooms = roomTypeRepository.findByActiveTrueOrderByMonthlyPriceAsc();
            StringBuilder sb = new StringBuilder("Here are our current rooms and live availability:\n");
            for (RoomType r : rooms) {
                sb.append("• ").append(r.getName()).append(" — ₹").append(r.getMonthlyPrice())
                        .append("/month (Deposit ₹").append(r.getSecurityDeposit()).append(") · ")
                        .append(r.getAvailableBeds()).append(" of ").append(r.getTotalBeds()).append(" beds available\n");
            }
            return sb.toString().trim();
        }
        if (containsAny(q, "join", "process", "procedure", "signup", "approve", "book", "visit")) {
            return "Procedure for joining " + pgProperties.name() + ":\n"
                    + String.join("\n", pgProperties.joiningSteps().stream().map(s -> "• " + s).toList());
        }
        if (containsAny(q, "rule", "quiet", "visitor", "smoke", "notice", "deposit", "terms", "policy")) {
            return "Key house rules:\n"
                    + String.join("\n", pgProperties.rules().stream().map(s -> "• " + s).toList());
        }
        if (containsAny(q, "where", "address", "location", "phone", "contact")) {
            return pgProperties.name() + " is located at " + pgProperties.address()
                    + ". You can reach us at " + pgProperties.phone() + " or submit a Book a Visit form on the landing page.";
        }
        return "I can help with room availability, pricing, joining procedure, house rules, and location for "
                + pgProperties.name() + ". Try asking \"Which rooms are available?\" or \"What is the joining procedure?\"";
    }

    private List<String> defaultPublicSuggestions() {
        return List.of(
                "Which rooms are available?",
                "What is the joining procedure?",
                "What are the house rules?",
                "Where is the PG located?"
        );
    }

    private boolean containsAny(String text, String... keywords) {
        for (String k : keywords) {
            if (text.contains(k)) return true;
        }
        return false;
    }
}
