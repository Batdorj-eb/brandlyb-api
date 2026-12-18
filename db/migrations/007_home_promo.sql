CREATE TABLE home_promo (
  id TEXT PRIMARY KEY,
  hero_dates TEXT NOT NULL,
  hero_title TEXT NOT NULL,
  hero_offer TEXT NOT NULL,
  hero_note TEXT NOT NULL,
  hero_image TEXT,
  tour_kicker TEXT NOT NULL,
  tour_title TEXT NOT NULL,
  tour_note TEXT NOT NULL,
  tour_action TEXT NOT NULL,
  tour_href TEXT NOT NULL DEFAULT '',
  featured_kicker TEXT NOT NULL,
  featured_title TEXT NOT NULL,
  featured_note TEXT NOT NULL,
  featured_action TEXT NOT NULL,
  featured_href TEXT NOT NULL DEFAULT ''
);

INSERT INTO home_promo (
  id, hero_dates, hero_title, hero_offer, hero_note,
  tour_kicker, tour_title, tour_note, tour_action,
  featured_kicker, featured_title, featured_note, featured_action
) VALUES (
  'home',
  '11.5 – 11.12',
  'Нээлтийн',
  '20% хүртэл',
  'Бүртгэлтэй дэлгүүрүүдийн сонгосон бараа нэг нүүрнээс. Дэлгүүр бүр өөрийн нэр, үнэ, нөөцтэй.',
  'ШИНЭ ХЭРЭГЛЭГЧ',
  '2 минутад танилцаарай',
  'Дэлгүүр сонгох, хайх, бараа үзэх алхам.',
  'Хөтөч үзэх',
  'ОНЦЛОХ',
  'Энэ долоо хоногийн сонголт',
  'Бүртгэлтэй дэлгүүрүүдийн шинэ орлого.',
  'Бараа үзэх'
);
