-- Adds two fintech projects to the production `projects` table, matching
-- frontend/src/content/index.ts. Run once, in one transaction.
-- Order after: 1 site, 2 Ledger (new), 3 Kafka demo, 4 MinuteBoard,
-- 5 Fraud Scoring (new), 6+ the rest.
BEGIN;

-- Stop if either project is already there, so a second run changes nothing.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM projects
             WHERE title IN ('Ledger + Payments Core', 'Real-Time Fraud Scoring')) THEN
    RAISE EXCEPTION 'fintech projects already present; nothing changed';
  END IF;
END $$;

UPDATE projects SET sort_order = sort_order + 2 WHERE sort_order >= 4;
UPDATE projects SET sort_order = sort_order + 1 WHERE sort_order BETWEEN 2 AND 3;

INSERT INTO projects (title, description, long_description, tags, stack, demo_url, repo_url, image_url, featured, sort_order, created_at) VALUES
($c$Ledger + Payments Core$c$,
 $c$A double-entry ledger and payments API: exact integer money, idempotent transfers, authorise-and-capture, and a Kafka change feed. The live demo runs on a fictional company's books.$c$,
 $c$Follows TigerBeetle's accounting model on PostgreSQL: four balance counters per account, client-chosen ids as idempotency keys, two-phase and linked transfers, and append-only history enforced by the database. A transactional outbox publishes every transfer to Kafka, and a reconciliation job proves the books balance.$c$,
 $c$["Java", "Spring Boot", "Kafka", "PostgreSQL", "Fintech"]$c$::jsonb,
 $c$["Java 21", "Spring Boot", "PostgreSQL", "Kafka", "Flyway"]$c$::jsonb,
 $c$https://ledger-core-demo.vercel.app$c$, $c$https://github.com/justcallmepratt/ledger-demo$c$, $c$$c$,
 true, 2, $c$2026-11-26$c$::timestamp),
($c$Real-Time Fraud Scoring$c$,
 $c$Scores synthetic card transactions on Kafka with velocity, impossible-travel and amount-spike rules, written in Rust. In progress: sprint 1 has the service shell, CI and containers in place.$c$,
 $c$The windows, state stores and exactly-once processing are built in Rust rather than borrowed from Kafka Streams, with a target of scoring within 500 ms at p95 and alerts on a live analyst console. Synthetic data only.$c$,
 $c$["Rust", "Kafka", "Fintech"]$c$::jsonb,
 $c$["Rust", "Kafka", "Schema Registry", "PostgreSQL", "Docker"]$c$::jsonb,
 $c$$c$, $c$https://github.com/justcallmepratt/fraud-scoring$c$, $c$$c$,
 false, 5, $c$2026-12-05$c$::timestamp);

COMMIT;
