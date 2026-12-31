package com.atulyam.pg.config;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUserAuthority;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService users(UserRepository repo) {
        return email -> repo.findByEmailIgnoreCase(email.trim().toLowerCase())
                .filter(u -> u.getRole() == User.Role.CUSTOMER)
                .map(u -> org.springframework.security.core.userdetails.User
                        .withUsername(u.getEmail())
                        .password(u.getPasswordHash() == null ? "" : u.getPasswordHash())
                        .roles("CUSTOMER")
                        .disabled(u.getStatus() != User.Status.APPROVED) // Core approval gate
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException("Customer not found"));
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${app.frontend-url}") String frontendUrl) {
        CorsConfiguration cfg = new CorsConfiguration();
        cfg.setAllowedOrigins(List.of(frontendUrl, "http://localhost:5173", "http://127.0.0.1:5173"));
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("Content-Type", "X-XSRF-TOKEN", "Authorization", "Accept"));
        cfg.setAllowCredentials(true);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }

    @Bean
    AuthenticationSuccessHandler oauthSuccessHandler(
            @Value("${app.owner-email}") String ownerEmail,
            @Value("${app.frontend-url}") String frontendUrl,
            UserService userService
    ) {
        return (request, response, authentication) -> {
            if (authentication.getPrincipal() instanceof OidcUser oidc) {
                boolean isAuthorizedOwner = ownerEmail.equalsIgnoreCase(oidc.getEmail())
                        && Boolean.TRUE.equals(oidc.getEmailVerified());
                if (!isAuthorizedOwner) {
                    // Explicitly reject any non-owner Google account
                    var session = request.getSession(false);
                    if (session != null) {
                        session.invalidate();
                    }
                    SecurityContextHolder.clearContext();
                    response.sendRedirect(frontendUrl + "/login?error=unauthorized_owner");
                    return;
                }
                userService.ensureOwnerUser(oidc.getEmail(), oidc.getFullName());
                response.sendRedirect(frontendUrl + "/owner");
                return;
            }
            response.sendRedirect(frontendUrl + "/login?error=oauth_failed");
        };
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            @Value("${app.owner-email}") String ownerEmail,
            @Value("${app.frontend-url}") String frontendUrl,
            AuthenticationSuccessHandler oauthSuccessHandler
    ) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .authorizeHttpRequests(a -> a
                        .requestMatchers(
                                "/actuator/health",
                                "/api/auth/**",
                                "/api/public/**",
                                "/oauth2/**",
                                "/login/oauth2/**",
                                "/error"
                        ).permitAll()
                        .requestMatchers("/api/owner/**").hasRole("OWNER")
                        .requestMatchers("/api/resident/**").hasRole("CUSTOMER")
                        .anyRequest().authenticated()
                )
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) -> {
                            String uri = req.getRequestURI();
                            if (uri.startsWith("/api/")) {
                                res.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                                res.setContentType("application/json");
                                res.getWriter().write("{\"status\":401,\"error\":\"Unauthorized\",\"message\":\"Please sign in to continue.\"}");
                            } else {
                                res.sendRedirect(frontendUrl + "/login");
                            }
                        })
                        .accessDeniedHandler((req, res, ex) -> {
                            res.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            res.setContentType("application/json");
                            res.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"message\":\"Access denied.\"}");
                        })
                )
                .csrf(c -> c
                        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler())
                        .ignoringRequestMatchers(
                                "/api/auth/signup",
                                "/api/auth/login",
                                "/api/auth/status",
                                "/api/public/**",
                                "/ws/**"
                        )
                )
                .httpBasic(Customizer.withDefaults()) // Customers / Section 6 curl tests
                .oauth2Login(o -> o
                        .userInfoEndpoint(u -> u.userAuthoritiesMapper(auths -> {
                            Set<GrantedAuthority> result = new HashSet<>(auths);
                            for (GrantedAuthority auth : auths) {
                                if (auth instanceof OidcUserAuthority oidc
                                        && ownerEmail.equalsIgnoreCase(oidc.getIdToken().getEmail())
                                        && Boolean.TRUE.equals(oidc.getIdToken().getEmailVerified())) {
                                    result.add(new SimpleGrantedAuthority("ROLE_OWNER"));
                                }
                            }
                            return result;
                        }))
                        .successHandler(oauthSuccessHandler)
                        .failureHandler((req, res, ex) ->
                                res.sendRedirect(frontendUrl + "/login?error=oauth_failed"))
                );

        return http.build();
    }
}
