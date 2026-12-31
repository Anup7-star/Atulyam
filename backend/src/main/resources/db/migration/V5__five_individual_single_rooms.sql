-- ==============================================================================
-- V5: Split into 5 individual Single Bed Room records (Room 1 to Room 5)
-- Each room has total_beds = 1, available_beds = 1 (Available) or 0 (Not Available)
-- so each room has its own card, price, and availability toggle in Owner Admin.
-- ==============================================================================

UPDATE room_types
SET slug = 'room-1',
    name = 'Room 1',
    description = 'Private single-occupancy room for one person only, featuring a single bed, attached washroom, study desk, wardrobe, high-speed Wi-Fi, and daily housekeeping.',
    total_beds = 1,
    available_beds = 1,
    amenities = '["Single Occupancy (1 Person)", "Attached Bathroom", "High-Speed Wi-Fi", "Study Desk", "Wardrobe", "Daily Housekeeping", "Power Backup"]'::jsonb,
    image_urls = '["/images/room-single.svg"]'::jsonb,
    active = TRUE,
    updated_at = NOW()
WHERE slug = 'single-sharing';

INSERT INTO room_types (slug, name, description, monthly_price, security_deposit, total_beds, available_beds, amenities, image_urls, active)
VALUES
(
    'room-2',
    'Room 2',
    'Private single-occupancy room for one person only, featuring a single bed, attached washroom, study desk, wardrobe, high-speed Wi-Fi, and daily housekeeping.',
    12000.00, 12000.00, 1, 1,
    '["Single Occupancy (1 Person)", "Attached Bathroom", "High-Speed Wi-Fi", "Study Desk", "Wardrobe", "Daily Housekeeping", "Power Backup"]'::jsonb,
    '["/images/room-single.svg"]'::jsonb,
    TRUE
),
(
    'room-3',
    'Room 3',
    'Private single-occupancy room for one person only, featuring a single bed, attached washroom, study desk, wardrobe, high-speed Wi-Fi, and daily housekeeping.',
    12000.00, 12000.00, 1, 1,
    '["Single Occupancy (1 Person)", "Attached Bathroom", "High-Speed Wi-Fi", "Study Desk", "Wardrobe", "Daily Housekeeping", "Power Backup"]'::jsonb,
    '["/images/room-single.svg"]'::jsonb,
    TRUE
),
(
    'room-4',
    'Room 4',
    'Private single-occupancy room for one person only, featuring a single bed, attached washroom, study desk, wardrobe, high-speed Wi-Fi, and daily housekeeping.',
    12000.00, 12000.00, 1, 1,
    '["Single Occupancy (1 Person)", "Attached Bathroom", "High-Speed Wi-Fi", "Study Desk", "Wardrobe", "Daily Housekeeping", "Power Backup"]'::jsonb,
    '["/images/room-single.svg"]'::jsonb,
    TRUE
),
(
    'room-5',
    'Room 5',
    'Private single-occupancy room for one person only, featuring a single bed, attached washroom, study desk, wardrobe, high-speed Wi-Fi, and daily housekeeping.',
    12000.00, 12000.00, 1, 1,
    '["Single Occupancy (1 Person)", "Attached Bathroom", "High-Speed Wi-Fi", "Study Desk", "Wardrobe", "Daily Housekeeping", "Power Backup"]'::jsonb,
    '["/images/room-single.svg"]'::jsonb,
    TRUE
)
ON CONFLICT (slug) DO NOTHING;
