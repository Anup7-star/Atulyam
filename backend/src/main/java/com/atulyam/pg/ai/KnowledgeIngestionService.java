package com.atulyam.pg.ai;

import com.atulyam.pg.common.PgProperties;
import com.atulyam.pg.room.RoomType;
import com.atulyam.pg.room.RoomTypeRepository;
import com.atulyam.pg.terms.TermsVersionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class KnowledgeIngestionService {

    private final RoomTypeRepository roomTypeRepository;
    private final TermsVersionRepository termsVersionRepository;
    private final PgProperties pgProperties;
    private final ObjectProvider<VectorStore> vectorStoreProvider;
    private final ObjectProvider<JdbcTemplate> jdbcTemplateProvider;

    public List<Document> buildPublicDocuments() {
        List<Document> docs = new ArrayList<>();

        for (RoomType r : roomTypeRepository.findByActiveTrueOrderByMonthlyPriceAsc()) {
            String text = """
                    Room Type: %s
                    Monthly Rent: INR %s
                    Security Deposit: INR %s
                    Total Beds: %d | Available Beds: %d (%s)
                    Description: %s
                    Amenities: %s
                    """.formatted(
                    r.getName(),
                    r.getMonthlyPrice(),
                    r.getSecurityDeposit(),
                    r.getTotalBeds(),
                    r.getAvailableBeds(),
                    r.getAvailableBeds() > 0 ? "Available now" : "Currently full",
                    r.getDescription() == null ? "" : r.getDescription(),
                    String.join(", ", r.getAmenities())
            );
            docs.add(new Document(text, Map.of("source", "room_type", "entity_id", String.valueOf(r.getId()))));
        }

        docs.add(new Document(
                "PG Name: " + pgProperties.name() + "\nAddress: " + pgProperties.address()
                        + "\nContact Phone: " + pgProperties.phone()
                        + "\nJoining Procedure:\n- " + String.join("\n- ", pgProperties.joiningSteps()),
                Map.of("source", "joining_procedure")
        ));

        docs.add(new Document(
                "House Rules:\n- " + String.join("\n- ", pgProperties.rules()),
                Map.of("source", "rules")
        ));

        termsVersionRepository.findFirstByCurrentTrue().ifPresent(tv ->
                docs.add(new Document(
                        "Terms & Conditions (" + tv.getVersion() + "): " + tv.getTitle() + "\n" + tv.getBodyMarkdown(),
                        Map.of("source", "terms", "version", tv.getVersion())
                ))
        );

        return docs;
    }

    public int reindexSafely() {
        VectorStore vectorStore = vectorStoreProvider.getIfAvailable();
        List<Document> docs = buildPublicDocuments();
        if (vectorStore == null) {
            log.debug("No pgvector embedding store active; serving live DB context fallback ({} docs).", docs.size());
            return 0;
        }
        try {
            JdbcTemplate jdbc = jdbcTemplateProvider.getIfAvailable();
            if (jdbc != null) {
                jdbc.execute("DELETE FROM vector_store");
            }
            vectorStore.add(docs);
            log.info("Re-indexed {} public PG documents into pgvector.", docs.size());
            return docs.size();
        } catch (Exception ex) {
            log.warn("pgvector re-index skipped: {}", ex.getMessage());
            return 0;
        }
    }

    public String retrieveRelevantContext(String query, int topK) {
        VectorStore vectorStore = vectorStoreProvider.getIfAvailable();
        if (vectorStore != null) {
            try {
                List<Document> hits = vectorStore.similaritySearch(
                        SearchRequest.builder().query(query).topK(topK).build()
                );
                if (hits != null && !hits.isEmpty()) {
                    return hits.stream().map(Document::getText).reduce((a, b) -> a + "\n---\n" + b).orElse("");
                }
            } catch (Exception ex) {
                log.debug("pgvector similaritySearch unavailable, falling back to live DB context: {}", ex.getMessage());
            }
        }
        return buildPublicDocuments().stream()
                .map(Document::getText)
                .reduce((a, b) -> a + "\n---\n" + b)
                .orElse("");
    }
}
