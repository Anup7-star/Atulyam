package com.atulyam.pg.document;

import com.atulyam.pg.config.StorageProperties;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class EncryptionServiceTest {

    @Test
    void encryptAndDecryptRoundTrip() {
        String key = Base64.getEncoder().encodeToString("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));
        EncryptionService service = new EncryptionService(new StorageProperties("./tmp", key, 5_242_880));

        byte[] plain = "Sensitive ID proof bytes".getBytes(StandardCharsets.UTF_8);
        var enc = service.encrypt(plain);

        assertNotEquals(new String(plain, StandardCharsets.UTF_8), new String(enc.ciphertext(), StandardCharsets.UTF_8));
        byte[] decrypted = service.decrypt(enc.ciphertext(), enc.ivBase64());
        assertArrayEquals(plain, decrypted);
    }

    @Test
    void masksAadhaarNumberLeavingOnlyLastFourDigits() {
        String key = Base64.getEncoder().encodeToString("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.UTF_8));
        EncryptionService service = new EncryptionService(new StorageProperties("./tmp", key, 5_242_880));

        assertEquals("XXXX-XXXX-9012", service.maskIdNumber(IdDocument.DocType.AADHAAR, "1234 5678 9012"));
        assertEquals("XXXXXX9012", service.maskIdNumber(IdDocument.DocType.PAN, "ABCDE19012"));
    }
}
