package com.atulyam.pg.auth;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    @Value("${app.owner-email}")
    private String ownerEmail;

    @Value("${app.owner-name:Atulyam PG Owner}")
    private String ownerName;

    public String extractEmail(Principal principal) {
        if (principal == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required");
        }
        if (principal instanceof Authentication auth && auth.getPrincipal() instanceof OidcUser oidc) {
            return oidc.getEmail().toLowerCase();
        }
        return principal.getName().toLowerCase();
    }

    public User requireCurrentUser(Principal principal) {
        String email = extractEmail(principal);
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User record not found"));
    }

    @Transactional
    public User ensureOwnerUser(String email, String displayName) {
        return userRepository.findByEmailIgnoreCase(email)
                .map(existing -> {
                    existing.setRole(User.Role.OWNER);
                    existing.setStatus(User.Status.APPROVED);
                    if (displayName != null && !displayName.isBlank()) {
                        existing.setName(displayName);
                    }
                    return userRepository.save(existing);
                })
                .orElseGet(() -> {
                    User owner = new User();
                    owner.setEmail(email.toLowerCase());
                    owner.setName(displayName != null && !displayName.isBlank() ? displayName : ownerName);
                    owner.setRole(User.Role.OWNER);
                    owner.setStatus(User.Status.APPROVED);
                    return userRepository.save(owner);
                });
    }

    public User findOwnerOrThrow() {
        return userRepository.findByEmailIgnoreCase(ownerEmail)
                .or(() -> userRepository.findFirstByRole(User.Role.OWNER))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Owner account has not signed in yet"));
    }
}
