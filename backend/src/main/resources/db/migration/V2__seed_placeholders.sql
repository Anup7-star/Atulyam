-- ==============================================================================
-- V2: Editable Placeholder Seed Data (SRS Section 7 Open Items)
-- Replace room pricing, photos, and Terms & Conditions via Owner Admin or here.
-- ==============================================================================

INSERT INTO room_types (slug, name, description, monthly_price, security_deposit, total_beds, available_beds, amenities, image_urls, active)
VALUES
(
    'single-sharing',
    'Single Private Room',
    'Spacious private room with attached washroom, study desk, wardrobe, and natural ventilation — ideal for focused professionals and students.',
    12000.00,
    12000.00,
    4,
    2,
    '["Attached Bathroom", "High-Speed Wi-Fi", "AC", "Study Desk", "Daily Housekeeping", "Power Backup", "Laundry Access"]'::jsonb,
    '["/images/room-single.svg"]'::jsonb,
    TRUE
),
(
    'double-sharing',
    'Double Sharing Room',
    'Bright twin-sharing room with individual wardrobes, ergonomic desks, ample storage, and optional AC cooling.',
    8500.00,
    8500.00,
    8,
    3,
    '["Twin Beds", "High-Speed Wi-Fi", "Individual Wardrobes", "Attached Bathroom", "Daily Housekeeping", "RO Drinking Water"]'::jsonb,
    '["/images/room-double.svg"]'::jsonb,
    TRUE
),
(
    'triple-sharing',
    'Triple Sharing Room',
    'Comfortable budget-friendly three-bed room with ventilated balcony access, lockers, and home-style meals included.',
    6500.00,
    6500.00,
    12,
    5,
    '["3 Single Beds", "High-Speed Wi-Fi", "Personal Lockers", "Common Lounge", "RO Drinking Water", "24x7 Security"]'::jsonb,
    '["/images/room-triple.svg"]'::jsonb,
    TRUE
);

INSERT INTO terms_versions (version, title, body_markdown, is_current)
VALUES (
    'v1.0',
    'Atulyam PG Resident Terms & Conditions (Draft v1.0)',
    E'## 1. Monthly Rent & Due Date\nRent is due every month on the calendar day matching your **joining date** (for example, joining on 23 December sets your due date to the 23rd of every month). If a month has fewer days than your joining day, rent is due on the **last day of that month**. Automated reminders are sent 1 day before the due date to both resident and owner.\n\n## 2. Security Deposit & Notice Period\nA refundable security deposit equal to **1 month''s rent** is payable at joining. A minimum **30-day written notice** is required before vacating. Refunds are settled within 7 working days after room inspection and clearance of pending dues.\n\n## 3. Identity Verification (DPDP Compliance)\nEvery resident must upload a valid government ID proof after owner approval. Uploaded documents are stored encrypted in private storage, accessible exclusively to the PG owner, and Aadhaar numbers are masked.\n\n## 4. House Rules & Conduct\n- Quiet hours are strictly observed from **10:30 PM to 6:30 AM**.\n- Visitors are permitted only in the common lounge between **9:00 AM and 8:00 PM**.\n- Smoking, alcohol, and illegal substances are prohibited anywhere on the premises.\n- Residents are responsible for keeping shared spaces clean and conserving electricity and water.\n\n## 5. Damage & Maintenance\nReport plumbing, electrical, or Wi-Fi issues via the **Complaints** tab inside the Resident Dashboard. Intentional damage to property or furnishings will be deducted from the security deposit.',
    TRUE
);
