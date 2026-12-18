CREATE TABLE featured (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('product', 'brand', 'store')),
  target_id TEXT NOT NULL,
  featured_from DATE NOT NULL,
  featured_until DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kind, target_id)
);

INSERT INTO featured (id, kind, target_id, featured_from, featured_until)
SELECT id, 'brand', id, featured_from, featured_until
FROM brands
WHERE featured_from IS NOT NULL AND featured_until IS NOT NULL;

ALTER TABLE brands DROP COLUMN featured_from, DROP COLUMN featured_until;
