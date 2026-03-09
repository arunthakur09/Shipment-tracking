-- Update shipment priorities
UPDATE shipments SET priority='urgent' WHERE id=3;
UPDATE shipments SET priority='high' WHERE id=1;
UPDATE shipments SET priority='high' WHERE id=2;
UPDATE shipments SET priority='low' WHERE id=4;
UPDATE shipments SET priority='medium' WHERE id=5;
UPDATE shipments SET is_fragile=1 WHERE id=1;
UPDATE shipments SET is_fragile=1 WHERE id=3;
UPDATE shipments SET reference_number='REF-2024-001' WHERE id=1;
UPDATE shipments SET reference_number='REF-2024-002' WHERE id=2;
UPDATE shipments SET insurance_value=1200.00 WHERE id=1;
UPDATE shipments SET insurance_value=500.00 WHERE id=3;

-- Sample notifications
INSERT OR IGNORE INTO notifications (type, title, message, shipment_id) VALUES
  ('warning', 'Delivery Overdue', 'Shipment TRK-20240002 is past estimated delivery date', 2),
  ('info', 'Out for Delivery', 'Shipment TRK-20240003 is out for delivery', 3),
  ('success', 'Package Delivered', 'Shipment TRK-20240001 has been delivered successfully', 1),
  ('error', 'Delivery Failed', 'Shipment TRK-20240002 had a failed delivery attempt', 2);
