-- ==============================================================================
-- V4: Update room inventory to EXACTLY 1 room type with 5 single-bed rooms
-- (Single occupancy: 1 person per room)
-- ==============================================================================

-- Update single room to 5 total / 5 available single-bed rooms
UPDATE room_types
SET name = 'Single Bed Room',
    description = 'Private single-occupancy room for one person only, featuring a single bed, attached washroom, study desk, wardrobe, high-speed Wi-Fi, and daily housekeeping.',
    total_beds = 5,
    available_beds = 5,
    amenities = '["Single Occupancy (1 Person)", "Attached Bathroom", "High-Speed Wi-Fi", "Study Desk", "Wardrobe", "Daily Housekeeping", "Power Backup"]'::jsonb,
    image_urls = '["/images/room-single.svg"]'::jsonb,
    active = TRUE,
    updated_at = NOW()
WHERE slug = 'single-sharing';

-- Remove unused multi-sharing placeholder rooms (or deactivate if referenced)
DELETE FROM room_types
WHERE slug IN ('double-sharing', 'triple-sharing')
  AND id NOT IN (SELECT DISTINCT room_type_id FROM residencies)
  AND id NOT IN (SELECT DISTINCT preferred_room_type_id FROM visit_requests WHERE preferred_room_type_id IS NOT NULL);

UPDATE room_types
SET active = FALSE, updated_at = NOW()
WHERE slug IN ('double-sharing', 'triple-sharing');
