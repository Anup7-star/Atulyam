package com.atulyam.pg.chat;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    @Query("""
        SELECT m FROM ChatMessage m
        WHERE (m.senderId = :a AND m.receiverId = :b)
           OR (m.senderId = :b AND m.receiverId = :a)
        ORDER BY m.sentAt ASC
    """)
    List<ChatMessage> findConversation(@Param("a") Long userA, @Param("b") Long userB);

    long countBySenderIdAndReceiverIdAndReadAtIsNull(Long senderId, Long receiverId);

    List<ChatMessage> findBySenderIdAndReceiverIdAndReadAtIsNull(Long senderId, Long receiverId);
}
