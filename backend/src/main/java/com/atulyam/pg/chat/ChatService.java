package com.atulyam.pg.chat;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ChatService {

    private final ChatMessageRepository repository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    public record ChatMessageView(
            Long id,
            Long senderId,
            String senderName,
            User.Role senderRole,
            Long receiverId,
            String body,
            Instant sentAt,
            Instant readAt
    ) {}

    public record ThreadSummary(
            Long userId,
            String name,
            String email,
            long unreadCount,
            String lastMessage,
            Instant lastSentAt
    ) {}

    @Transactional
    public ChatMessageView sendMessage(Principal principal, Long receiverId, String rawBody) {
        if (rawBody == null || rawBody.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Message cannot be empty.");
        }
        User sender = userService.requireCurrentUser(principal);
        User receiver;

        if (sender.getRole() == User.Role.CUSTOMER) {
            // Residents can only chat with the PG Owner
            receiver = userService.findOwnerOrThrow();
        } else {
            if (receiverId == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Receiver is required.");
            }
            receiver = userRepository.findById(receiverId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recipient not found"));
        }

        ChatMessage msg = new ChatMessage();
        msg.setSenderId(sender.getId());
        msg.setReceiverId(receiver.getId());
        msg.setBody(rawBody.trim());
        ChatMessage saved = repository.save(msg);

        ChatMessageView view = toView(saved, sender);

        messagingTemplate.convertAndSendToUser(receiver.getEmail(), "/queue/messages", view);
        messagingTemplate.convertAndSendToUser(sender.getEmail(), "/queue/messages", view);
        return view;
    }

    @Transactional
    public List<ChatMessageView> getConversation(Long userIdA, Long userIdB, Long markReadFromSenderId) {
        if (markReadFromSenderId != null) {
            Long readerId = markReadFromSenderId.equals(userIdA) ? userIdB : userIdA;
            var unread = repository.findBySenderIdAndReceiverIdAndReadAtIsNull(markReadFromSenderId, readerId);
            if (!unread.isEmpty()) {
                Instant now = Instant.now();
                unread.forEach(m -> m.setReadAt(now));
                repository.saveAll(unread);
            }
        }
        return repository.findConversation(userIdA, userIdB)
                .stream()
                .map(m -> toView(m, userRepository.findById(m.getSenderId()).orElse(null)))
                .toList();
    }

    public List<ThreadSummary> listOwnerThreads(User owner) {
        return userRepository.findByStatusOrderByCreatedAtDesc(User.Status.APPROVED)
                .stream()
                .filter(u -> u.getRole() == User.Role.CUSTOMER)
                .map(resident -> {
                    var conv = repository.findConversation(owner.getId(), resident.getId());
                    ChatMessage last = conv.isEmpty() ? null : conv.get(conv.size() - 1);
                    long unread = repository.countBySenderIdAndReceiverIdAndReadAtIsNull(resident.getId(), owner.getId());
                    return new ThreadSummary(
                            resident.getId(),
                            resident.getName(),
                            resident.getEmail(),
                            unread,
                            last != null ? last.getBody() : null,
                            last != null ? last.getSentAt() : null
                    );
                })
                .toList();
    }

    private ChatMessageView toView(ChatMessage m, User sender) {
        return new ChatMessageView(
                m.getId(),
                m.getSenderId(),
                sender != null ? sender.getName() : "User",
                sender != null ? sender.getRole() : User.Role.CUSTOMER,
                m.getReceiverId(),
                m.getBody(),
                m.getSentAt(),
                m.getReadAt()
        );
    }
}
