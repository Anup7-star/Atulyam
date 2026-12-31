package com.atulyam.pg.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.storage")
public record StorageProperties(
        String idDir,
        String encryptionKey,
        long maxBytes
) {}
