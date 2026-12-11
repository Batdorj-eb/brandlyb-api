ALTER TABLE stores ADD COLUMN image TEXT;
ALTER TABLE brands ADD COLUMN image TEXT;
ALTER TABLE products ADD COLUMN image TEXT;

UPDATE stores SET image = '/uploads/seed/' || slug || '.jpg'
WHERE slug IN (
  'nomad', 'arva', 'sarnai', 'tumen', 'altan', 'khoton', 'gerel',
  'orgil', 'mandal', 'naran', 'dalai', 'erdenet', 'soyol', 'khuvsgul'
);

UPDATE stores SET image = '/uploads/seed/shop.jpg' WHERE image IS NULL;

UPDATE products SET image = '/uploads/seed/p1.jpg' WHERE id = 'p1';
UPDATE products SET image = '/uploads/seed/p2.jpg' WHERE id = 'p2';
UPDATE products SET image = '/uploads/seed/p3.jpg' WHERE id = 'p3';
UPDATE products SET image = '/uploads/seed/p4.jpg' WHERE id = 'p4';
UPDATE products SET image = '/uploads/seed/p5.jpg' WHERE id = 'p5';
UPDATE products SET image = '/uploads/seed/p6.jpg' WHERE id = 'p6';
UPDATE products SET image = '/uploads/seed/p7.jpg' WHERE id = 'p7';
UPDATE products SET image = '/uploads/seed/p8.jpg' WHERE id = 'p8';
UPDATE products SET image = '/uploads/seed/p9.jpg' WHERE id = 'p9';
UPDATE products SET image = '/uploads/seed/p10.jpg' WHERE id = 'p10';
UPDATE products SET image = '/uploads/seed/p11.jpg' WHERE id = 'p11';
UPDATE products SET image = '/uploads/seed/p12.jpg' WHERE id = 'p12';
UPDATE products SET image = '/uploads/seed/cap.jpg' WHERE name = 'Гүйлтийн малгай' AND image IS NULL;
UPDATE products SET image = '/uploads/seed/cashmere.jpg' WHERE name = 'test baraa' AND image IS NULL;

UPDATE brands SET image = '/uploads/seed/brand-nike.jpg' WHERE slug = 'nike';
UPDATE brands SET image = '/uploads/seed/brand-samsung.jpg' WHERE slug = 'samsung';
UPDATE brands SET image = '/uploads/seed/brand-lego.jpg' WHERE slug = 'lego';
UPDATE brands SET image = '/uploads/seed/brand-uniqlo.jpg' WHERE slug = 'uniqlo';
UPDATE brands SET image = '/uploads/seed/brand-sony.jpg' WHERE slug = 'sony';
UPDATE brands SET image = '/uploads/seed/brand-apple.jpg' WHERE slug = 'apple';
UPDATE brands SET image = '/uploads/seed/cashmere.jpg' WHERE slug = 'cashemere' AND image IS NULL;
