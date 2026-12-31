package com.atulyam.pg.document;

import com.atulyam.pg.config.StorageProperties;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * AES-256-GCM encryption for private ID proof documents (NFR-03 / India DPDP compliance).
 */
@Service
public class EncryptionService {

    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int IV_LENGTH_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final SecretKey key;
    private final SecureRandom secureRandom = new SecureRandom();

    public record EncryptedPayload(byte[] ciphertext, String ivBase64, String sha256Hex) {}

    public EncryptionService(StorageProperties props) {
        byte[] raw = Base64.getDecoder().decode(props.encryptionKey());
        if (raw.length != 32) {
            throw new IllegalStateException("app.storage.encryption-key must decode to exactly 32 bytes for AES-256-GCM");
        }
        this.key = new SecretKeySpec(raw, "AES");
    }

    public EncryptedPayload encrypt(byte[] plaintext) {
        try {
            byte[] iv = new byte[IV_LENGTH_BYTES];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ciphertext = cipher.doFinal(plaintext);
            String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(plaintext));
            return new EncryptedPayload(ciphertext, Base64.getEncoder().encodeToString(iv), sha);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt document", ex);
        }
    }

    public byte[] decrypt(byte[] ciphertext, String ivBase64) {
        try {
            byte[] iv = Base64.getDecoder().decode(ivBase64);
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            return cipher.doFinal(ciphertext);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to decrypt document", ex);
        }
    }

    /**
     * Masks sensitive Aadhaar / ID numbers so full numbers are never persisted in the database.
     */
    public String maskIdNumber(IdDocument.DocType docType, String rawNumber) {
        if (rawNumber == null || rawNumber.isBlank()) {
            return null;
        }
        String digitsOrChars = rawNumber.replaceAll("[\\s-]", "").toUpperCase();
        if (digitsOrChars.length() <= 4) {
            return "XXXX";
        }
        String last4 = digitsOrChars.substring(digitsOrChars.length() - 4);
        if (docType == IdDocument.DocType.AADHAAR) {
            return "XXXX-XXXX-" + last4;
        }
        return "X".repeat(Math.max(4, digitsOrChars.length() - 4)) + last4;
    }
}
