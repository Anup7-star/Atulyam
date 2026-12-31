-- ==============================================================================
-- V1: Initial Schema for Atulyam PG Management Website (PostgreSQL 17 + pgvector)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (Customers & single verified Owner)
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL,
    phone           VARCHAR(30),
    password_hash   VARCHAR(255),
    role            VARCHAR(20)  NOT NULL DEFAULT 'CUSTOMER'
                    CHECK (role IN ('OWNER', 'CUSTOMER')),
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_users_email_lower ON users (LOWER(email));
CREATE INDEX idx_users_status ON users (status);

-- 2. Room Types
CREATE TABLE room_types (
    id               BIGSERIAL PRIMARY KEY,
    slug             VARCHAR(80)    NOT NULL UNIQUE,
    name             VARCHAR(120)   NOT NULL,
    description      TEXT,
    monthly_price    NUMERIC(10, 2) NOT NULL CHECK (monthly_price >= 0),
    security_deposit NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (security_deposit >= 0),
    total_beds       INTEGER        NOT NULL CHECK (total_beds >= 0),
    available_beds   INTEGER        NOT NULL CHECK (available_beds >= 0 AND available_beds <= total_beds),
    amenities        JSONB          NOT NULL DEFAULT '[]'::jsonb,
    image_urls       JSONB          NOT NULL DEFAULT '[]'::jsonb,
    active           BOOLEAN        NOT NULL DEFAULT TRUE,
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- 3. Residencies (links an approved customer to a room type & joining date)
CREATE TABLE residencies (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    room_type_id  BIGINT         NOT NULL REFERENCES room_types (id),
    bed_label     VARCHAR(40),
    joining_date  DATE           NOT NULL,
    monthly_rent  NUMERIC(10, 2) NOT NULL CHECK (monthly_rent >= 0),
    due_day       SMALLINT       NOT NULL CHECK (due_day BETWEEN 1 AND 31),
    vacated_date  DATE,
    status        VARCHAR(20)    NOT NULL DEFAULT 'ACTIVE'
                  CHECK (status IN ('ACTIVE', 'VACATED')),
    created_at    TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_residencies_active_user
    ON residencies (user_id) WHERE status = 'ACTIVE';

-- 4. Terms & Conditions Versions
CREATE TABLE terms_versions (
    id            BIGSERIAL PRIMARY KEY,
    version       VARCHAR(40)  NOT NULL UNIQUE,
    title         VARCHAR(200) NOT NULL,
    body_markdown TEXT         NOT NULL,
    is_current    BOOLEAN      NOT NULL DEFAULT FALSE,
    published_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 5. Terms Acceptances
CREATE TABLE terms_acceptances (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    terms_version_id BIGINT      NOT NULL REFERENCES terms_versions (id),
    accepted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_address       VARCHAR(64),
    UNIQUE (user_id, terms_version_id)
);

-- 6. ID Proof Documents (encrypted at rest in private storage; Aadhaar masked)
CREATE TABLE id_documents (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    doc_type            VARCHAR(30)  NOT NULL
                        CHECK (doc_type IN ('AADHAAR', 'PAN', 'PASSPORT', 'COLLEGE_ID')),
    masked_number       VARCHAR(40),
    storage_path        VARCHAR(255) NOT NULL UNIQUE,
    encryption_iv       VARCHAR(64)  NOT NULL,
    mime_type           VARCHAR(100) NOT NULL,
    sha256_hash         VARCHAR(64)  NOT NULL,
    verification_status VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                        CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    owner_note          TEXT,
    ai_flag_note        VARCHAR(255),
    verified_by         BIGINT REFERENCES users (id),
    uploaded_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    verified_at         TIMESTAMPTZ
);

CREATE INDEX idx_id_documents_user ON id_documents (user_id, uploaded_at DESC);
CREATE INDEX idx_id_documents_status ON id_documents (verification_status);

-- 7. Monthly Rent Payments
CREATE TABLE payments (
    id                 BIGSERIAL PRIMARY KEY,
    residency_id       BIGINT         NOT NULL REFERENCES residencies (id) ON DELETE CASCADE,
    cycle_month        DATE           NOT NULL,
    due_date           DATE           NOT NULL,
    amount             NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
    late_fee           NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (late_fee >= 0),
    status             VARCHAR(20)    NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'PAID', 'OVERDUE')),
    gateway_provider   VARCHAR(20)    NOT NULL DEFAULT 'MOCK'
                       CHECK (gateway_provider IN ('RAZORPAY', 'MOCK', 'MANUAL')),
    gateway_order_id   VARCHAR(120)   UNIQUE,
    gateway_payment_id VARCHAR(120)   UNIQUE,
    receipt_ref        VARCHAR(120),
    paid_at            TIMESTAMPTZ,
    reminder_sent      BOOLEAN        NOT NULL DEFAULT FALSE,
    reminder_sent_at   TIMESTAMPTZ,
    created_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    UNIQUE (residency_id, cycle_month)
);

CREATE INDEX idx_payments_status_due ON payments (status, due_date);

-- 8. In-App Notifications (idempotent via dedupe_key)
CREATE TABLE notifications (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type        VARCHAR(30)  NOT NULL
                CHECK (type IN ('RENT_REMINDER', 'RENT_OVERDUE', 'APPROVAL', 'COMPLAINT', 'VISIT', 'SYSTEM')),
    title       VARCHAR(200) NOT NULL,
    body        TEXT         NOT NULL,
    is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
    dedupe_key  VARCHAR(180) UNIQUE,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications (user_id, created_at DESC);

-- 9. Real-time Chat Messages (Owner <-> Resident)
CREATE TABLE chat_messages (
    id          BIGSERIAL PRIMARY KEY,
    sender_id   BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    receiver_id BIGINT      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body        TEXT        NOT NULL,
    sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at     TIMESTAMPTZ
);

CREATE INDEX idx_chat_pair ON chat_messages (sender_id, receiver_id, sent_at DESC);
CREATE INDEX idx_chat_unread ON chat_messages (receiver_id, read_at) WHERE read_at IS NULL;

-- 10. Complaints
CREATE TABLE complaints (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT       NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title          VARCHAR(200) NOT NULL,
    description    TEXT         NOT NULL,
    category       VARCHAR(30)  NOT NULL DEFAULT 'OTHER'
                   CHECK (category IN ('PLUMBING', 'ELECTRICAL', 'WIFI', 'CLEANING', 'FOOD', 'SECURITY', 'OTHER')),
    urgency        VARCHAR(20)  NOT NULL DEFAULT 'MEDIUM'
                   CHECK (urgency IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    status         VARCHAR(20)  NOT NULL DEFAULT 'OPEN'
                   CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    owner_response TEXT,
    ai_classified  BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complaints_user ON complaints (user_id, created_at DESC);
CREATE INDEX idx_complaints_status_urgency ON complaints (status, urgency);

-- 11. Public Visit Requests
CREATE TABLE visit_requests (
    id                     BIGSERIAL PRIMARY KEY,
    name                   VARCHAR(150) NOT NULL,
    phone                  VARCHAR(30)  NOT NULL,
    email                  VARCHAR(255),
    preferred_room_type_id BIGINT REFERENCES room_types (id),
    preferred_date         DATE         NOT NULL,
    preferred_slot         VARCHAR(40),
    notes                  TEXT,
    status                 VARCHAR(20)  NOT NULL DEFAULT 'NEW'
                           CHECK (status IN ('NEW', 'CONTACTED', 'VISITED', 'CANCELLED')),
    created_at             TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 12. Audit Log (tracks owner actions on sensitive records such as ID proofs)
CREATE TABLE audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    actor_id    BIGINT REFERENCES users (id),
    action      VARCHAR(80) NOT NULL,
    target_type VARCHAR(60) NOT NULL,
    target_id   VARCHAR(80),
    metadata    JSONB       NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Spring AI pgvector store (768 dims matches Gemini text-embedding & Ollama nomic-embed-text)
CREATE TABLE vector_store (
    id        UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    content   TEXT NOT NULL,
    metadata  JSONB DEFAULT '{}'::jsonb,
    embedding vector(768)
);

CREATE INDEX idx_vector_store_embedding
    ON vector_store USING hnsw (embedding vector_cosine_ops);
