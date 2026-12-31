package com.atulyam.pg;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
@ConfigurationPropertiesScan
public class AtulyamPgApplication {
    public static void main(String[] args) {
        // Windows JVMs in India report legacy "Asia/Calcutta", which PostgreSQL 17 rejects.
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
        SpringApplication.run(AtulyamPgApplication.class, args);
    }
}
