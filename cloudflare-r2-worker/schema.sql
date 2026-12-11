-- Cloudflare D1 schema for Elyndra Post-it notes.
-- Apply with:
--   npx wrangler d1 execute elyndra-notes --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'yellow',
  x INTEGER NOT NULL DEFAULT 100,
  y INTEGER NOT NULL DEFAULT 100,
  w INTEGER NOT NULL DEFAULT 220,
  h INTEGER NOT NULL DEFAULT 200,
  rotation REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
