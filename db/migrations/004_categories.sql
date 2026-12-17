CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  parent_id TEXT REFERENCES categories (id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX categories_parent_id_idx ON categories (parent_id);

INSERT INTO categories (id, name, sort_order) VALUES
  ('cat-electronics', 'Электроник', 1),
  ('cat-women', 'Эмэгтэй хувцас', 2),
  ('cat-men', 'Эрэгтэй хувцас', 3),
  ('cat-sport', 'Спорт, аялал', 4),
  ('cat-beauty', 'Гоо сайхан', 5),
  ('cat-home', 'Гэр ахуй', 6),
  ('cat-toys', 'Тоглоом', 7),
  ('cat-books', 'Ном', 8);
