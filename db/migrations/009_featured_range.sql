ALTER TABLE brands
  ADD COLUMN featured_from DATE,
  ADD COLUMN featured_until DATE;

UPDATE brands
SET featured_from = featured_week::date,
    featured_until = featured_week::date + 6
WHERE featured_week ~ '^\d{4}-\d{2}-\d{2}$';

ALTER TABLE brands DROP COLUMN featured_week;
