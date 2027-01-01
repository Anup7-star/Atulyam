package com.atulyam.pg.common;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app.pg")
public record PgProperties(
        String name,
        String ownerName,
        String ownerEmail,
        String address,
        String phone,
        String mapUrl,
        String mapEmbedUrl,
        List<String> joiningSteps,
        List<String> rules
) {}
