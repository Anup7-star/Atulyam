package com.atulyam.pg.terms;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "terms_versions")
@Getter
@Setter
public class TermsVersion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String version;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "body_markdown", nullable = false, columnDefinition = "text")
    private String bodyMarkdown;

    @Column(name = "is_current", nullable = false)
    private boolean current = false;

    @Column(name = "published_at", nullable = false)
    private Instant publishedAt = Instant.now();
}
