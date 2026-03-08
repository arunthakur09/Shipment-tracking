-- Seed customers
INSERT OR IGNORE INTO customers (name, email, phone, company, address) VALUES
  ('Alice Johnson', 'alice@example.com', '+1-555-0101', 'TechCorp Inc.', '123 Main St, New York, NY 10001'),
  ('Bob Martinez', 'bob@example.com', '+1-555-0102', 'Global Supplies Ltd.', '456 Oak Ave, Los Angeles, CA 90001'),
  ('Carol White', 'carol@example.com', '+1-555-0103', 'FastShip Co.', '789 Pine Rd, Chicago, IL 60601'),
  ('David Kim', 'david@example.com', '+1-555-0104', 'Prime Logistics', '101 Elm St, Houston, TX 77001');

-- Seed shipments
INSERT OR IGNORE INTO shipments (tracking_number, customer_id, origin, destination, carrier, service_type, status, weight, description, estimated_delivery) VALUES
  ('TRK-20240001', 1, 'New York, NY', 'Los Angeles, CA', 'FedEx', 'express', 'delivered', 2.5, 'Electronics - Laptop', '2024-01-15'),
  ('TRK-20240002', 2, 'Chicago, IL', 'Houston, TX', 'UPS', 'standard', 'in_transit', 5.0, 'Office Supplies', '2024-03-20'),
  ('TRK-20240003', 3, 'Los Angeles, CA', 'New York, NY', 'DHL', 'overnight', 'out_for_delivery', 1.2, 'Documents', '2024-03-10'),
  ('TRK-20240004', 4, 'Houston, TX', 'Chicago, IL', 'USPS', 'standard', 'pending', 8.0, 'Furniture Parts', '2024-03-25'),
  ('TRK-20240005', 1, 'New York, NY', 'Miami, FL', 'FedEx', 'standard', 'processing', 3.3, 'Clothing', '2024-03-22');

-- Seed shipment events
INSERT OR IGNORE INTO shipment_events (shipment_id, status, location, description) VALUES
  (1, 'pending', 'New York, NY', 'Shipment created and label generated'),
  (1, 'processing', 'New York, NY', 'Package picked up by carrier'),
  (1, 'in_transit', 'Philadelphia, PA', 'In transit to destination'),
  (1, 'in_transit', 'Charlotte, NC', 'In transit - arrived at sorting facility'),
  (1, 'out_for_delivery', 'Los Angeles, CA', 'Out for delivery'),
  (1, 'delivered', 'Los Angeles, CA', 'Package delivered successfully'),
  (2, 'pending', 'Chicago, IL', 'Shipment created and label generated'),
  (2, 'processing', 'Chicago, IL', 'Package picked up by carrier'),
  (2, 'in_transit', 'St. Louis, MO', 'In transit to destination'),
  (3, 'pending', 'Los Angeles, CA', 'Shipment created and label generated'),
  (3, 'processing', 'Los Angeles, CA', 'Package picked up by carrier'),
  (3, 'in_transit', 'Phoenix, AZ', 'In transit to destination'),
  (3, 'out_for_delivery', 'New York, NY', 'Out for delivery'),
  (4, 'pending', 'Houston, TX', 'Shipment created, awaiting pickup'),
  (5, 'pending', 'New York, NY', 'Shipment created and label generated'),
  (5, 'processing', 'New York, NY', 'Package received at warehouse');
