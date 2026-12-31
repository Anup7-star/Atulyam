package com.atulyam.pg.chat;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final UserService userService;
    private final UserRepository userRepository;

    public record SendChatRequest(Long receiverId, @NotBlank String body) {}

    @MessageMapping("/chat.send")
    public void sendViaStomp(@Payload SendChatRequest req, Principal principal) {
        chatService.sendMessage(principal, req.receiverId(), req.body());
    }

    @GetMapping("/api/resident/chat/messages")
    public List<ChatService.ChatMessageView> residentMessages(Principal principal) {
        User resident = userService.requireCurrentUser(principal);
        var ownerOpt = userRepository.findFirstByRole(User.Role.OWNER);
        if (ownerOpt.isEmpty()) {
            return List.of();
        }
        return chatService.getConversation(resident.getId(), ownerOpt.get().getId(), ownerOpt.get().getId());
    }

    @PostMapping("/api/resident/chat/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatService.ChatMessageView residentSend(@Valid @RequestBody SendChatRequest req, Principal principal) {
        return chatService.sendMessage(principal, null, req.body());
    }

    @GetMapping("/api/owner/chat/threads")
    public List<ChatService.ThreadSummary> ownerThreads(Principal principal) {
        User owner = userService.requireCurrentUser(principal);
        return chatService.listOwnerThreads(owner);
    }

    @GetMapping("/api/owner/chat/threads/{residentUserId}")
    public List<ChatService.ChatMessageView> ownerConversation(@PathVariable Long residentUserId, Principal principal) {
        User owner = userService.requireCurrentUser(principal);
        userRepository.findById(residentUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resident not found"));
        return chatService.getConversation(owner.getId(), residentUserId, residentUserId);
    }

    @PostMapping("/api/owner/chat/threads/{residentUserId}")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatService.ChatMessageView ownerSend(@PathVariable Long residentUserId,
                                                 @Valid @RequestBody SendChatRequest req,
                                                 Principal principal) {
        return chatService.sendMessage(principal, residentUserId, req.body());
    }
}
