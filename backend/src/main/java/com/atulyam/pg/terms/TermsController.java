package com.atulyam.pg.terms;

import com.atulyam.pg.ai.KnowledgeIngestionService;
import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.Instant;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class TermsController {

    private final TermsVersionRepository termsVersionRepository;
    private final TermsAcceptanceRepository termsAcceptanceRepository;
    private final UserService userService;
    private final KnowledgeIngestionService knowledgeIngestionService;

    public record PublishTermsRequest(
            @NotBlank String version,
            @NotBlank String title,
            @NotBlank String bodyMarkdown
    ) {}

    @GetMapping("/api/public/terms/current")
    public TermsVersion current() {
        return termsVersionRepository.findFirstByCurrentTrue()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No active terms version"));
    }

    @GetMapping("/api/resident/terms/status")
    public Map<String, Object> status(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        TermsVersion current = current();
        var acc = termsAcceptanceRepository.findByUserIdAndTermsVersionId(u.getId(), current.getId());
        return Map.of(
                "version", current.getVersion(),
                "title", current.getTitle(),
                "bodyMarkdown", current.getBodyMarkdown(),
                "accepted", acc.isPresent(),
                "acceptedAt", acc.map(a -> a.getAcceptedAt().toString()).orElse("")
        );
    }

    @PostMapping("/api/resident/terms/accept")
    @Transactional
    public Map<String, Object> accept(Principal principal, HttpServletRequest request) {
        User u = userService.requireCurrentUser(principal);
        TermsVersion current = current();
        TermsAcceptance acc = termsAcceptanceRepository
                .findByUserIdAndTermsVersionId(u.getId(), current.getId())
                .orElseGet(() -> {
                    TermsAcceptance a = new TermsAcceptance();
                    a.setUserId(u.getId());
                    a.setTermsVersionId(current.getId());
                    a.setAcceptedAt(Instant.now());
                    a.setIpAddress(request.getRemoteAddr());
                    return termsAcceptanceRepository.save(a);
                });
        return Map.of(
                "accepted", true,
                "version", current.getVersion(),
                "acceptedAt", acc.getAcceptedAt()
        );
    }

    @PostMapping("/api/owner/terms")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TermsVersion publish(@Valid @RequestBody PublishTermsRequest req) {
        if (termsVersionRepository.findByVersion(req.version().trim()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Terms version already exists");
        }
        termsVersionRepository.findFirstByCurrentTrue().ifPresent(prev -> {
            prev.setCurrent(false);
            termsVersionRepository.save(prev);
        });
        TermsVersion tv = new TermsVersion();
        tv.setVersion(req.version().trim());
        tv.setTitle(req.title().trim());
        tv.setBodyMarkdown(req.bodyMarkdown());
        tv.setCurrent(true);
        TermsVersion saved = termsVersionRepository.save(tv);
        knowledgeIngestionService.reindexSafely();
        return saved;
    }
}
