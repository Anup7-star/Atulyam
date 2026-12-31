package com.atulyam.pg.notification;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.mail-from:no-reply@atulyampg.local}")
    private String mailFrom;

    public void sendAsync(String to, String subject, String body) {
        if (to == null || to.isBlank()) {
            return;
        }
        try {
            SimpleMailMessage msg = new SimpleMailMessage();
            msg.setFrom(mailFrom);
            msg.setTo(to);
            msg.setSubject(subject);
            msg.setText(body);
            mailSender.send(msg);
            log.info("Email sent to {} with subject '{}'", to, subject);
        } catch (Exception ex) {
            // Never break transactional API flows if Mailpit/SMTP isn't running yet
            log.warn("Could not send email to {} (SMTP unavailable?): {}", to, ex.getMessage());
        }
    }
}
