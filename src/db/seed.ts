import bcrypt from "bcryptjs";
import { pool } from "./pool";
import { writeLog } from "./logs";
import { currentWeek } from "../lib/week";

const week = currentWeek();

const stores = [
  ["nomad", "Номад", "Н", "#ea580c", "Батбаяр", "99110001"],
  ["arva", "Арва", "А", "#db2777", "Саран", "99110002"],
  ["sarnai", "Сарнай", "С", "#7c3aed", "Оюунаа", "99110003"],
  ["tumen", "Түмэн", "Т", "#2563eb", "Тэмүүлэн", "99110004"],
  ["altan", "Алтан", "Ал", "#ca8a04", "Энхбат", "99110005"],
  ["khoton", "Хотон", "Х", "#059669", "Номин", "99110006"],
  ["gerel", "Гэрэл", "Г", "#dc2626", "Мөнхзул", "99110007"],
  ["orgil", "Оргил", "О", "#0284c7", "Ганзориг", "99110008"],
  ["mandal", "Мандал", "М", "#4f46e5", "Анхбаяр", "99110009"],
  ["naran", "Наран", "На", "#d97706", "Солонго", "99110010"],
  ["dalai", "Далай", "Д", "#0f766e", "Эрдэнэ", "99110011"],
  ["erdenet", "Эрдэнэ", "Э", "#b45309", "Билгүүн", "99110012"],
  ["soyol", "Соёл", "Со", "#9333ea", "Уянга", "99110013"],
  ["khuvsgul", "Хөвсгөл", "Хө", "#0369a1", "Төгөлдөр", "99110014"],
] as const;

const brands = [
  ["nike", "Nike", week],
  ["samsung", "Samsung", week],
  ["lego", "LEGO", week],
  ["uniqlo", "Uniqlo", null],
  ["sony", "Sony", null],
  ["apple", "Apple", null],
] as const;

const products = [
  ["p1", "Гүйлтийн пүүз", "189,000₮", "nomad", "nike", "Спорт, аялал", "Өдөр тутмын гүйлтэнд.", true],
  ["p2", "Спорт өмд", "79,000₮", "orgil", "nike", "Эрэгтэй хувцас", "Хөнгөн, сунадаг өмд.", false],
  ["p3", "Утасгүй чихэвч", "159,000₮", "tumen", "samsung", "Электроник", "Дуу чимээ дарах горимтой.", true],
  ["p4", "Зөөврийн цэнэглэгч", "45,000₮", "orgil", "samsung", "Электроник", "10,000 mAh.", false],
  ["p5", "Хотын иж бүрдэл", "96,000₮", "khoton", "lego", "Тоглоом", "6-аас дээш нас.", true],
  ["p6", "Эвлүүлдэг машин", "64,000₮", "mandal", "lego", "Тоглоом", "128 хэсэгтэй.", false],
  ["p7", "Ноосон цамц", "89,000₮", "sarnai", "uniqlo", "Эмэгтэй хувцас", "Өвлийн ноосон цамц.", false],
  ["p8", "Маалинган цамц", "64,000₮", "arva", "uniqlo", "Эрэгтэй хувцас", "Зуны энгийн цамц.", true],
  ["p9", "Чанга яригч", "98,000₮", "tumen", "sony", "Электроник", "Гэрт болон гадаа.", false],
  ["p10", "Ухаалаг цаг", "210,000₮", "naran", "apple", "Электроник", "Өдрийн идэвх бүртгэнэ.", true],
  ["p11", "Арьсан гутал", "189,000₮", "altan", "nike", "Эрэгтэй хувцас", "Өдөр тутмын гутал.", false],
  ["p12", "Барилгын ном", "19,000₮", "soyol", "lego", "Ном", "LEGO загварын зурагтай ном.", false],
] as const;

async function seed() {
  const adminHash = await bcrypt.hash("admin123", 10);
  const storeHash = await bcrypt.hash("store123", 10);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("TRUNCATE activity_logs, products, brands, stores, users RESTART IDENTITY CASCADE");
    await client.query(
      `INSERT INTO users (id, email, password_hash, name, role)
       VALUES ('u-admin', 'admin@brandlyb.mn', $1, 'Системийн админ', 'system_admin')`,
      [adminHash],
    );

    for (const [slug, name, mark, color, owner, phone] of stores) {
      const userId = `u-${slug}`;
      await client.query(
        `INSERT INTO users (id, email, password_hash, name, role)
         VALUES ($1, $2, $3, $4, 'store_admin')`,
        [userId, `${slug}@lyb.shop`, storeHash, owner],
      );
      await client.query(
        `INSERT INTO stores (id, slug, name, mark, color, owner_name, phone, email, about, owner_user_id, image)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          `s-${slug}`,
          slug,
          name,
          mark,
          color,
          owner,
          phone,
          `${slug}@lyb.shop`,
          `${name} дэлгүүр Brand Lyb дээр өөрийн бараагаа зардаг.`,
          userId,
          `/uploads/seed/${slug}.jpg`,
        ],
      );
    }

    for (const [slug, name, featured] of brands) {
      await client.query("INSERT INTO brands (id, slug, name, featured_week, image) VALUES ($1, $2, $3, $4, $5)", [
        `b-${slug}`,
        slug,
        name,
        featured,
        `/uploads/seed/brand-${slug}.jpg`,
      ]);
    }

    for (const [id, name, price, storeSlug, brandSlug, category, description, verified] of products) {
      await client.query(
        `INSERT INTO products (id, name, price, store_id, brand_id, category, description, verified, image, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now() - ($10 || ' minutes')::interval)`,
        [id, name, price, `s-${storeSlug}`, `b-${brandSlug}`, category, description, verified, `/uploads/seed/${id}.jpg`, id.slice(1)],
      );
    }

    await writeLog(
      {
        actorUserId: "u-admin",
        action: "system.seed",
        entityType: "system",
        entityId: null,
        detail: "Анхны дэлгүүр, брэнд, бараа, хэрэглэгчийг ачааллаа",
      },
      client,
    );
    await client.query("COMMIT");
    console.log("seeded");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

seed()
  .then(() => pool.end())
  .catch(async (error: unknown) => {
    console.error(error);
    await pool.end();
    process.exit(1);
  });
