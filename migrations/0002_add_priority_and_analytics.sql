-- Add priority to shipments
ALTER TABLE shipments ADD COLUMN priority TEXT NOT NULL DEFAULT 'medium';
ALTER TABLE shipments ADD COLUMN is_fragile INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shipments ADD COLUMN insurance_value REAL;
ALTER TABLE shipments ADD COLUMN reference_number TEXT;

-- Notifications/alerts table
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  shipment_id INTEGER,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (shipment_id) REFERENCES shipments(id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_shipment ON notifications(shipment_id);
