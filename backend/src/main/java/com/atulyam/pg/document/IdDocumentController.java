package com.atulyam.pg.document;

import com.atulyam.pg.auth.User;
import com.atulyam.pg.auth.UserRepository;
import com.atulyam.pg.auth.UserService;
import com.atulyam.pg.common.AuditService;
import com.atulyam.pg.config.StorageProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class IdDocumentController {

    private static final Set<String> ALLOWED_MIME = Set.of("application/pdf", "image/jpeg", "image/png");

    private final IdDocumentRepository repository;
    private final UserRepository userRepository;
    private final UserService userService;
    private final EncryptionService encryptionService;
    private final StorageProperties storageProperties;
    private final AuditService auditService;

    public record DocumentView(
            Long id,
            Long userId,
            String userName,
            String userEmail,
            IdDocument.DocType docType,
            String maskedNumber,
            String mimeType,
            IdDocument.VerificationStatus verificationStatus,
            String ownerNote,
            String aiFlagNote,
            Instant uploadedAt,
            Instant verifiedAt
    ) {}

    public record VerifyRequest(String note) {}

    @GetMapping("/api/resident/id-documents")
    public List<DocumentView> myDocs(Principal principal) {
        User u = userService.requireCurrentUser(principal);
        return repository.findByUserIdOrderByUploadedAtDesc(u.getId())
                .stream()
                .map(d -> toView(d, u))
                .toList();
    }

    @PostMapping(value = "/api/resident/id-documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentView upload(@RequestParam("file") MultipartFile file,
                               @RequestParam("docType") IdDocument.DocType docType,
                               @RequestParam(value = "idNumber", required = false) String idNumber,
                               Principal principal) throws IOException {
        User u = userService.requireCurrentUser(principal);

        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Uploaded file is empty.");
        }
        if (file.getSize() > storageProperties.maxBytes()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File exceeds maximum allowed size of 5 MB.");
        }
        String mime = file.getContentType() == null ? "" : file.getContentType().toLowerCase();
        if (!ALLOWED_MIME.contains(mime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PDF, JPEG, and PNG files are allowed.");
        }

        byte[] rawBytes = file.getBytes();
        var encrypted = encryptionService.encrypt(rawBytes);

        Path dir = Path.of(storageProperties.idDir()).toAbsolutePath().normalize();
        Files.createDirectories(dir);
        String filename = UUID.randomUUID() + ".enc";
        Path target = dir.resolve(filename);
        Files.write(target, encrypted.ciphertext());

        IdDocument doc = new IdDocument();
        doc.setUserId(u.getId());
        doc.setDocType(docType);
        doc.setMaskedNumber(encryptionService.maskIdNumber(docType, idNumber));
        doc.setStoragePath(filename);
        doc.setEncryptionIv(encrypted.ivBase64());
        doc.setMimeType(mime);
        doc.setSha256Hash(encrypted.sha256Hex());
        doc.setVerificationStatus(IdDocument.VerificationStatus.PENDING);

        // Basic heuristic pre-check flag (never sends ID images to cloud free-tier LLM)
        if (rawBytes.length < 15_000) {
            doc.setAiFlagNote("Low file size (<15 KB) — please inspect image clarity manually.");
        }

        IdDocument saved = repository.save(doc);
        auditService.log(u.getId(), "ID_UPLOADED", "ID_DOCUMENT", String.valueOf(saved.getId()),
                Map.of("docType", docType.name(), "maskedNumber", doc.getMaskedNumber() == null ? "" : doc.getMaskedNumber()));
        return toView(saved, u);
    }

    @GetMapping("/api/owner/id-documents")
    public List<DocumentView> ownerList() {
        return repository.findAllByOrderByUploadedAtDesc()
                .stream()
                .map(d -> toView(d, userRepository.findById(d.getUserId()).orElse(null)))
                .toList();
    }

    @GetMapping("/api/owner/id-documents/{id}/file")
    public ResponseEntity<byte[]> ownerDownload(@PathVariable Long id, Principal principal) throws IOException {
        User owner = userService.requireCurrentUser(principal);
        IdDocument doc = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));

        Path dir = Path.of(storageProperties.idDir()).toAbsolutePath().normalize();
        Path filePath = dir.resolve(doc.getStoragePath()).normalize();
        if (!filePath.startsWith(dir) || !Files.exists(filePath)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Stored encrypted document not found");
        }

        byte[] decrypted = encryptionService.decrypt(Files.readAllBytes(filePath), doc.getEncryptionIv());
        auditService.log(owner.getId(), "ID_VIEWED", "ID_DOCUMENT", String.valueOf(doc.getId()),
                Map.of("residentUserId", doc.getUserId()));

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"id-proof-" + doc.getId() + "\"")
                .contentType(MediaType.parseMediaType(doc.getMimeType()))
                .body(decrypted);
    }

    @PostMapping("/api/owner/id-documents/{id}/{action}")
    public DocumentView ownerVerify(@PathVariable Long id,
                                    @PathVariable String action,
                                    @RequestBody(required = false) VerifyRequest req,
                                    Principal principal) {
        User owner = userService.requireCurrentUser(principal);
        IdDocument.VerificationStatus status = switch (action.toLowerCase()) {
            case "verify" -> IdDocument.VerificationStatus.VERIFIED;
            case "reject" -> IdDocument.VerificationStatus.REJECTED;
            default -> throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown action");
        };

        IdDocument doc = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));
        doc.setVerificationStatus(status);
        doc.setOwnerNote(req != null ? req.note() : null);
        doc.setVerifiedBy(owner.getId());
        doc.setVerifiedAt(Instant.now());
        IdDocument saved = repository.save(doc);

        auditService.log(owner.getId(), "ID_" + status.name(), "ID_DOCUMENT", String.valueOf(saved.getId()),
                Map.of("residentUserId", saved.getUserId()));
        return toView(saved, userRepository.findById(saved.getUserId()).orElse(null));
    }

    private DocumentView toView(IdDocument d, User u) {
        return new DocumentView(
                d.getId(),
                d.getUserId(),
                u != null ? u.getName() : "Unknown",
                u != null ? u.getEmail() : "",
                d.getDocType(),
                d.getMaskedNumber(),
                d.getMimeType(),
                d.getVerificationStatus(),
                d.getOwnerNote(),
                d.getAiFlagNote(),
                d.getUploadedAt(),
                d.getVerifiedAt()
        );
    }
}
