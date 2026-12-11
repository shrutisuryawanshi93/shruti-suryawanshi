-- SQLite. All records are synthetic and deliberately small.
-- Invoice outcomes use the latest attempt; attempt outcomes count each attempt.
CREATE TABLE subscriptions (id INTEGER PRIMARY KEY, collection_path TEXT NOT NULL);
CREATE TABLE invoices (id INTEGER PRIMARY KEY, subscription_id INTEGER NOT NULL REFERENCES subscriptions(id));
CREATE TABLE payment_attempts (id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id), attempted_at TEXT NOT NULL, outcome TEXT NOT NULL);
CREATE TABLE tickets (id INTEGER PRIMARY KEY, invoice_id INTEGER NOT NULL REFERENCES invoices(id), category TEXT NOT NULL);

INSERT INTO subscriptions VALUES (1,'postpaid-linked'),(2,'postpaid-linked'),(3,'standard'),(4,'standard');
INSERT INTO invoices VALUES
  (101,1),(102,1),(103,1),(104,1),(105,2),(106,2),(107,2),(108,2),
  (109,3),(110,3),(111,3),(112,3),(113,4),(114,4),(115,4),(116,4);
INSERT INTO payment_attempts VALUES
  (1,101,'2026-11-01','failed'),(2,101,'2026-11-02','failed'),
  (3,102,'2026-11-01','failed'),(4,102,'2026-11-02','paid'),
  (5,103,'2026-11-01','paid'),(6,104,'2026-11-01','failed'),
  (7,105,'2026-11-01','paid'),(8,106,'2026-11-01','failed'),(9,106,'2026-11-02','failed'),
  (10,107,'2026-11-01','paid'),(11,109,'2026-11-01','failed'),
  (12,110,'2026-11-01','failed'),(13,110,'2026-11-02','paid'),(14,111,'2026-11-01','paid'),
  (15,112,'2026-11-01','failed'),(16,112,'2026-11-02','failed'),(17,113,'2026-11-01','paid'),
  (18,114,'2026-11-01','failed'),(19,114,'2026-11-02','paid'),(20,115,'2026-11-01','paid');
INSERT INTO tickets VALUES
  (1,101,'renewal status'),(2,101,'posting reconciliation'),(3,104,'renewal status'),
  (4,106,'renewal status'),(5,109,'renewal status'),(6,112,'renewal status'),
  (7,112,'posting reconciliation'),(8,102,'receipt'),(9,105,'activation date'),(10,108,'activation date');

-- Collapse attempts and tickets separately to keep one row per invoice.
CREATE VIEW invoice_summary AS
WITH ranked_attempts AS (
  SELECT invoice_id, outcome,
         ROW_NUMBER() OVER (PARTITION BY invoice_id ORDER BY attempted_at DESC, id DESC) AS rank_latest,
         ROW_NUMBER() OVER (PARTITION BY invoice_id ORDER BY attempted_at, id) AS rank_first
  FROM payment_attempts
), ticket_counts AS (
  SELECT invoice_id, COUNT(*) AS ticket_count
  FROM tickets GROUP BY invoice_id
)
SELECT i.id, s.collection_path, COALESCE(latest.outcome, 'no attempt') AS latest_outcome,
       first.outcome AS first_outcome, COALESCE(t.ticket_count, 0) AS ticket_count
FROM invoices i
JOIN subscriptions s ON s.id = i.subscription_id
LEFT JOIN ranked_attempts latest ON latest.invoice_id = i.id AND latest.rank_latest = 1
LEFT JOIN ranked_attempts first ON first.invoice_id = i.id AND first.rank_first = 1
LEFT JOIN ticket_counts t ON t.invoice_id = i.id;

SELECT latest_outcome, COUNT(*) AS invoices, SUM(ticket_count) AS support_tickets,
       SUM(CASE WHEN ticket_count > 0 THEN 1 ELSE 0 END) AS invoiced_cases_with_tickets
FROM invoice_summary GROUP BY latest_outcome ORDER BY latest_outcome;

SELECT COUNT(*) AS attempted_invoices,
       SUM(CASE WHEN latest_outcome = 'failed' THEN 1 ELSE 0 END) AS latest_failed_invoices,
       SUM(CASE WHEN first_outcome = 'failed' THEN 1 ELSE 0 END) AS initially_failed_invoices,
       SUM(CASE WHEN first_outcome = 'failed' AND latest_outcome = 'paid' THEN 1 ELSE 0 END) AS subsequently_paid_invoices
FROM invoice_summary WHERE latest_outcome <> 'no attempt';

SELECT COUNT(*) AS attempts, SUM(CASE WHEN outcome = 'failed' THEN 1 ELSE 0 END) AS failed_attempts
FROM payment_attempts;

SELECT category, COUNT(*) AS tickets, COUNT(DISTINCT invoice_id) AS distinct_invoices
FROM tickets GROUP BY category ORDER BY tickets DESC, category;
