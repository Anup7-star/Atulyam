package com.atulyam.pg.ai;

import com.atulyam.pg.complaint.Complaint;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.util.Locale;

@Service
@RequiredArgsConstructor
@Slf4j
public class ComplaintAiClassifier {

    private final ObjectProvider<ChatModel> chatModelProvider;

    public record TriageResult(Complaint.Category category, Complaint.Urgency urgency, boolean aiPowered) {}

    public TriageResult classify(String title, String description) {
        String combined = (title + " " + description).trim();
        ChatModel chatModel = chatModelProvider.getIfAvailable();

        if (chatModel != null) {
            try {
                String prompt = """
                        Classify this PG resident complaint into EXACTLY one category and one urgency.
                        Categories: PLUMBING, ELECTRICAL, WIFI, CLEANING, FOOD, SECURITY, OTHER
                        Urgencies: LOW, MEDIUM, HIGH, CRITICAL
                        Respond with ONLY: CATEGORY|URGENCY
                        Complaint: %s
                        """.formatted(combined);
                String raw = chatModel.call(prompt);
                if (raw != null && raw.contains("|")) {
                    String[] parts = raw.trim().toUpperCase(Locale.ROOT).split("\\|");
                    if (parts.length == 2) {
                        var cat = Complaint.Category.valueOf(parts[0].trim());
                        var urg = Complaint.Urgency.valueOf(parts[1].trim());
                        return new TriageResult(cat, urg, true);
                    }
                }
            } catch (Exception ex) {
                log.debug("AI complaint classifier fallback triggered: {}", ex.getMessage());
            }
        }

        return heuristicClassify(combined.toLowerCase(Locale.ROOT));
    }

    private TriageResult heuristicClassify(String text) {
        Complaint.Category category = Complaint.Category.OTHER;
        if (containsAny(text, "leak", "pipe", "tap", "water", "flush", "drain", "shower", "bathroom")) {
            category = Complaint.Category.PLUMBING;
        } else if (containsAny(text, "power", "light", "fan", "switch", "socket", "shock", "spark", "ac ", "geyser")) {
            category = Complaint.Category.ELECTRICAL;
        } else if (containsAny(text, "wifi", "wi-fi", "internet", "router", "network", "speed")) {
            category = Complaint.Category.WIFI;
        } else if (containsAny(text, "clean", "trash", "garbage", "dirty", "smell", "pest", "cockroach", "housekeeping")) {
            category = Complaint.Category.CLEANING;
        } else if (containsAny(text, "food", "meal", "breakfast", "lunch", "dinner", "tiffin", "kitchen")) {
            category = Complaint.Category.FOOD;
        } else if (containsAny(text, "lock", "door", "theft", "gate", "security", "cctv", "stranger")) {
            category = Complaint.Category.SECURITY;
        }

        Complaint.Urgency urgency = Complaint.Urgency.MEDIUM;
        if (containsAny(text, "spark", "shock", "fire", "flood", "gas", "unsafe", "emergency", "theft", "broken lock")) {
            urgency = Complaint.Urgency.CRITICAL;
        } else if (containsAny(text, "no water", "no power", "no electricity", "urgent", "blocked", "overflow")) {
            urgency = Complaint.Urgency.HIGH;
        } else if (containsAny(text, "minor", "suggestion", "slow", "request")) {
            urgency = Complaint.Urgency.LOW;
        }

        return new TriageResult(category, urgency, false);
    }

    private boolean containsAny(String text, String... keywords) {
        for (String k : keywords) {
            if (text.contains(k)) return true;
        }
        return false;
    }
}
