-- ==============================================================================
-- V3: UPI QR Code Payment & Owner Confirmation Workflow
-- Customer scans QR -> clicks "Scanned / Paid" -> status = CONFIRMING
-- Only owner clicking Confirm in Admin Portal moves status -> PAID
-- ==============================================================================

ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments
    ADD CONSTRAINT payments_status_check
    CHECK (status IN ('PENDING', 'CONFIRMING', 'PAID', 'OVERDUE'));

ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_gateway_provider_check;
ALTER TABLE payments
    ADD CONSTRAINT payments_gateway_provider_check
    CHECK (gateway_provider IN ('UPI_QR', 'RAZORPAY', 'MOCK', 'MANUAL'));

ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS utr_ref VARCHAR(120),
    ADD COLUMN IF NOT EXISTS scanned_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS owner_payment_note TEXT;

CREATE TABLE IF NOT EXISTS pg_payment_settings (
    id              BIGINT PRIMARY KEY,
    payee_name      VARCHAR(150) NOT NULL DEFAULT 'Atulyam PG',
    upi_id          VARCHAR(120) NOT NULL DEFAULT 'atulyampg@upi',
    instructions    TEXT         NOT NULL DEFAULT 'Scan this QR code with any UPI app (GPay, PhonePe, Paytm), pay the exact rent amount, then click "I Have Scanned & Paid". Your payment will remain "Payment Confirming" until the owner confirms receipt.',
    qr_storage_path VARCHAR(255),
    qr_mime_type    VARCHAR(100),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

INSERT INTO pg_payment_settings (id, payee_name, upi_id)
VALUES (1, 'Atulyam PG', 'atulyampg@upi')
ON CONFLICT (id) DO NOTHING;
