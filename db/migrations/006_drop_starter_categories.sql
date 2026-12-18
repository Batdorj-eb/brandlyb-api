UPDATE categories
SET parent_id = NULL
WHERE parent_id IN (
  'cat-electronics',
  'cat-women',
  'cat-men',
  'cat-sport',
  'cat-beauty',
  'cat-home',
  'cat-toys',
  'cat-books'
);

DELETE FROM categories
WHERE id IN (
  'cat-electronics',
  'cat-women',
  'cat-men',
  'cat-sport',
  'cat-beauty',
  'cat-home',
  'cat-toys',
  'cat-books'
)
AND name NOT IN (SELECT category FROM products);
