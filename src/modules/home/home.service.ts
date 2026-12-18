import { pool } from "../../db/pool";
import { writeLog } from "../../db/logs";

export type HomePromo = {
  heroDates: string;
  heroTitle: string;
  heroOffer: string;
  heroNote: string;
  heroImage: string | null;
  tourKicker: string;
  tourTitle: string;
  tourNote: string;
  tourAction: string;
  tourHref: string;
  featuredKicker: string;
  featuredTitle: string;
  featuredNote: string;
  featuredAction: string;
  featuredHref: string;
};

type HomeRow = {
  hero_dates: string;
  hero_title: string;
  hero_offer: string;
  hero_note: string;
  hero_image: string | null;
  tour_kicker: string;
  tour_title: string;
  tour_note: string;
  tour_action: string;
  tour_href: string;
  featured_kicker: string;
  featured_title: string;
  featured_note: string;
  featured_action: string;
  featured_href: string;
};

const fallback: HomePromo = {
  heroDates: "11.5 – 11.12",
  heroTitle: "Нээлтийн",
  heroOffer: "20% хүртэл",
  heroNote: "Бүртгэлтэй дэлгүүрүүдийн сонгосон бараа нэг нүүрнээс. Дэлгүүр бүр өөрийн нэр, үнэ, нөөцтэй.",
  heroImage: null,
  tourKicker: "ШИНЭ ХЭРЭГЛЭГЧ",
  tourTitle: "2 минутад танилцаарай",
  tourNote: "Дэлгүүр сонгох, хайх, бараа үзэх алхам.",
  tourAction: "Хөтөч үзэх",
  tourHref: "",
  featuredKicker: "ОНЦЛОХ",
  featuredTitle: "Энэ долоо хоногийн сонголт",
  featuredNote: "Бүртгэлтэй дэлгүүрүүдийн шинэ орлого.",
  featuredAction: "Бараа үзэх",
  featuredHref: "",
};

function mapRow(row: HomeRow): HomePromo {
  return {
    heroDates: row.hero_dates,
    heroTitle: row.hero_title,
    heroOffer: row.hero_offer,
    heroNote: row.hero_note,
    heroImage: row.hero_image,
    tourKicker: row.tour_kicker,
    tourTitle: row.tour_title,
    tourNote: row.tour_note,
    tourAction: row.tour_action,
    tourHref: row.tour_href,
    featuredKicker: row.featured_kicker,
    featuredTitle: row.featured_title,
    featuredNote: row.featured_note,
    featuredAction: row.featured_action,
    featuredHref: row.featured_href,
  };
}

export async function getHomePromo() {
  const result = await pool.query<HomeRow>(
    `SELECT hero_dates, hero_title, hero_offer, hero_note, hero_image,
            tour_kicker, tour_title, tour_note, tour_action, tour_href,
            featured_kicker, featured_title, featured_note, featured_action, featured_href
     FROM home_promo WHERE id = 'home'`,
  );
  const row = result.rows[0];
  return row ? mapRow(row) : fallback;
}

export async function updateHomePromo(actorId: string, input: HomePromo) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO home_promo (
         id, hero_dates, hero_title, hero_offer, hero_note, hero_image,
         tour_kicker, tour_title, tour_note, tour_action, tour_href,
         featured_kicker, featured_title, featured_note, featured_action, featured_href
       ) VALUES ('home', $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       ON CONFLICT (id) DO UPDATE SET
         hero_dates = EXCLUDED.hero_dates,
         hero_title = EXCLUDED.hero_title,
         hero_offer = EXCLUDED.hero_offer,
         hero_note = EXCLUDED.hero_note,
         hero_image = EXCLUDED.hero_image,
         tour_kicker = EXCLUDED.tour_kicker,
         tour_title = EXCLUDED.tour_title,
         tour_note = EXCLUDED.tour_note,
         tour_action = EXCLUDED.tour_action,
         tour_href = EXCLUDED.tour_href,
         featured_kicker = EXCLUDED.featured_kicker,
         featured_title = EXCLUDED.featured_title,
         featured_note = EXCLUDED.featured_note,
         featured_action = EXCLUDED.featured_action,
         featured_href = EXCLUDED.featured_href`,
      [
        input.heroDates,
        input.heroTitle,
        input.heroOffer,
        input.heroNote,
        input.heroImage,
        input.tourKicker,
        input.tourTitle,
        input.tourNote,
        input.tourAction,
        input.tourHref,
        input.featuredKicker,
        input.featuredTitle,
        input.featuredNote,
        input.featuredAction,
        input.featuredHref,
      ],
    );
    await writeLog(
      {
        actorUserId: actorId,
        action: "home.update",
        entityType: "home",
        entityId: "home",
        detail: "Нүүрний баннер, шинэ хэрэглэгч, онцлох картыг шинэчиллээ",
      },
      client,
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  return getHomePromo();
}
