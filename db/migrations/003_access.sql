ALTER TABLE users
  ADD COLUMN access TEXT NOT NULL DEFAULT 'full' CHECK (access IN ('full', 'readonly'));
