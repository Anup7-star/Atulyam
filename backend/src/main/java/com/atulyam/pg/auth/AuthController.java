package com.atulyam.pg.auth;

import com.atulyam.pg.terms.TermsAcceptanceRepository;
import com.atulyam.pg.terms.TermsVersionRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final TermsVersionRepository termsVersionRepository;
    private final TermsAcceptanceRepository termsAcceptanceRepository;

    public record SignupRequest(
            @NotBlank String name,
            @NotBlank @Email String email,
            String phone,
            @Size(min = 8, max = 72) @NotNull String password
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record UserView(
            Long id,
            String name,
            String email,
            String phone,
            User.Role role,
            User.Status status,
            Instant createdAt
    ) {
        public static UserView of(User u) {
            return new UserView(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getRole(), u.getStatus(), u.getCreatedAt());
        }
    }

    public record MeView(
            Long id,
            String name,
            String email,
            String phone,
            User.Role role,
            User.Status status,
            boolean termsAccepted,
            String currentTermsVersion
    ) {}

    @PostMapping("/auth/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public UserView signup(@Valid @RequestBody SignupRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered");
        }
        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(email);
        u.setPhone(req.phone() != null ? req.phone().trim() : null);
        u.setPasswordHash(passwordEncoder.encode(req.password()));
        u.setRole(User.Role.CUSTOMER);
        u.setStatus(User.Status.PENDING);
        return UserView.of(userRepository.save(u));
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req,
                                   HttpServletRequest request,
                                   HttpServletResponse response) {
        String email = req.email().trim().toLowerCase();
        User u = userRepository.findByEmailIgnoreCase(email)
                .filter(user -> user.getRole() == User.Role.CUSTOMER)
                .orElse(null);

        if (u == null || u.getPasswordHash() == null || !passwordEncoder.matches(req.password(), u.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Invalid email or password."));
        }

        if (u.getStatus() == User.Status.PENDING) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "status", "PENDING",
                            "message", "Your account is awaiting approval from the PG owner."
                    ));
        }

        if (u.getStatus() == User.Status.REJECTED) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "status", "REJECTED",
                            "message", "Your account request was declined by the PG owner. Please contact the PG directly."
                    ));
        }

        var auth = UsernamePasswordAuthenticationToken.authenticated(
                u.getEmail(),
                null,
                List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER"))
        );
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        new HttpSessionSecurityContextRepository().saveContext(context, request, response);

        return ResponseEntity.ok(buildMe(u));
    }

    @PostMapping("/auth/status")
    public ResponseEntity<?> checkStatus(@Valid @RequestBody LoginRequest req) {
        String email = req.email().trim().toLowerCase();
        User u = userRepository.findByEmailIgnoreCase(email)
                .filter(user -> user.getRole() == User.Role.CUSTOMER)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (u.getPasswordHash() == null || !passwordEncoder.matches(req.password(), u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        return ResponseEntity.ok(Map.of(
                "name", u.getName(),
                "email", u.getEmail(),
                "status", u.getStatus().name()
        ));
    }

    @PostMapping("/auth/logout")
    public Map<String, String> logout(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return Map.of("message", "Logged out");
    }

    @GetMapping("/auth/csrf")
    public CsrfToken csrf(CsrfToken token) {
        return token;
    }

    @GetMapping("/me")
    public MeView me(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        return buildMe(u);
    }

    private MeView buildMe(User u) {
        var currentTerms = termsVersionRepository.findFirstByCurrentTrue();
        boolean accepted = currentTerms
                .map(t -> termsAcceptanceRepository.existsByUserIdAndTermsVersionId(u.getId(), t.getId()))
                .orElse(true);
        return new MeView(
                u.getId(),
                u.getName(),
                u.getEmail(),
                u.getPhone(),
                u.getRole(),
                u.getStatus(),
                u.getRole() == User.Role.OWNER || accepted,
                currentTerms.map(t -> t.getVersion()).orElse(null)
        );
    }
}
