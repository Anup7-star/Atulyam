package com.atulyam.pg.ai;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserService;
import com.atulyam.pg.room.PublicRoomController;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.security.Principal;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class AiController {

    private final PgAiService pgAiService;
    private final KnowledgeIngestionService knowledgeIngestionService;
    private final UserService userService;

    public record ChatPromptRequest(@NotBlank String message) {}
    public record SuggestReplyRequest(String lastResidentMessage) {}

    @PostMapping("/api/public/ai/chat")
    public PgAiService.AiReply publicChat(@Valid @RequestBody ChatPromptRequest req) {
        return pgAiService.answerPublic(req.message());
    }

    @GetMapping("/api/public/ai/recommend-rooms")
    public List<PublicRoomController.RoomView> recommendRooms(
            @RequestParam(required = false) BigDecimal maxBudget,
            @RequestParam(required = false) String sharing
    ) {
        return pgAiService.recommendRooms(maxBudget, sharing)
                .stream()
                .map(PublicRoomController.RoomView::of)
                .toList();
    }

    @PostMapping("/api/resident/ai/chat")
    public PgAiService.AiReply residentChat(@Valid @RequestBody ChatPromptRequest req, Principal principal) {
        User resident = userService.requireCurrentUser(principal);
        return pgAiService.answerResident(resident, req.message());
    }

    @PostMapping("/api/owner/ai/reindex")
    public Map<String, Object> reindex() {
        int count = knowledgeIngestionService.reindexSafely();
        return Map.of("indexedDocuments", count);
    }

    @PostMapping("/api/owner/ai/suggest-reply")
    public Map<String, List<String>> suggestReply(@RequestBody SuggestReplyRequest req) {
        return Map.of("suggestions", pgAiService.suggestOwnerReplies(req.lastResidentMessage()));
    }
}
