import type { PoolClient } from "pg";
import { pool } from "../../db/pool";
import { writeLog } from "../../db/logs";
import { HttpError, notFound } from "../../http/errors";
import { categories } from "../../lib/categories";
import { formatPrice } from "../../lib/price";
import { uniqueSlug } from "../../lib/slug";

const pageSize = 10;

export function readPage(value: unknown) {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 100000) return 1;
  return page;
}

async function paged<R>(
  countSql: string,
  listSql: string,
  page: number,
  map: (row: { [key: string]: any }) => R,
  params: unknown[] = [],
) {
  const offset = (page - 1) * pageSize;
  const [count, rows] = await Promise.all([
    pool.query<{ count: string }>(countSql, params),
    pool.query(listSql, [...params, pageSize, offset]),
  ]);
  return {
    page,
    pageSize,
    total: Number(count.rows[0]?.count ?? 0),
    items: rows.rows.map(map),
  };
}

export function listStores(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM stores",
    `SELECT id, slug, name, owner_name, phone, email, about, image, created_at
     FROM stores
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      owner: row.owner_name,
      phone: row.phone,
      email: row.email,
      about: row.about,
      image: row.image,
      createdAt: row.created_at.toISOString(),
    }),
  );
}

export function listUsers(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM users",
    `SELECT u.id, u.name, u.email, u.role, u.created_at, s.name AS store_name
     FROM users u
     LEFT JOIN stores s ON s.owner_user_id = u.id
     ORDER BY u.created_at DESC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      storeName: row.store_name,
      createdAt: row.created_at.toISOString(),
    }),
  );
}

const productSelect = `SELECT p.id, p.name, p.price, p.category, p.description, p.verified, p.image, p.created_at,
        s.name AS store_name, b.name AS brand_name, b.slug AS brand_slug
 FROM products p
 JOIN stores s ON s.id = p.store_id
 JOIN brands b ON b.id = p.brand_id`;

function mapProduct(row: { [key: string]: any }) {
  return {
    id: row.id,
    name: row.name,
    price: row.price,
    category: row.category,
    description: row.description,
    verified: row.verified,
    storeName: row.store_name,
    brandName: row.brand_name,
    brandSlug: row.brand_slug,
    image: row.image,
    createdAt: row.created_at.toISOString(),
  };
}

export function listProducts(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM products",
    `${productSelect} ORDER BY p.created_at DESC LIMIT $1 OFFSET $2`,
    page,
    mapProduct,
  );
}

export function listAuthentic(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM products",
    `${productSelect} ORDER BY p.verified ASC, p.created_at DESC LIMIT $1 OFFSET $2`,
    page,
    mapProduct,
  );
}

export function listBrands(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM brands",
    `SELECT id, slug, name, featured_week, image, created_at
     FROM brands
     ORDER BY name ASC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      featuredWeek: row.featured_week,
      image: row.image,
      createdAt: row.created_at.toISOString(),
    }),
  );
}

export function listFeatured(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM brands WHERE featured_week IS NOT NULL",
    `SELECT id, slug, name, featured_week, image, created_at
     FROM brands
     WHERE featured_week IS NOT NULL
     ORDER BY featured_week DESC, name ASC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      featuredWeek: row.featured_week,
      image: row.image,
      createdAt: row.created_at.toISOString(),
    }),
  );
}

export function listLogs(page: number) {
  return paged(
    "SELECT count(*)::text AS count FROM activity_logs",
    `SELECT l.id, l.action, l.detail, l.created_at, u.name AS actor_name, u.email AS actor_email, u.role AS actor_role
     FROM activity_logs l
     LEFT JOIN users u ON u.id = l.actor_user_id
     ORDER BY l.created_at DESC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      action: row.action,
      detail: row.detail,
      createdAt: row.created_at.toISOString(),
      actorName: row.actor_name,
      actorEmail: row.actor_email,
      actorRole: row.actor_role,
    }),
  );
}

async function withTx(work: (client: PoolClient) => Promise<void>) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await work(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function takenSlugs(client: PoolClient, table: "stores" | "brands", exceptId: string) {
  const result = await client.query<{ slug: string }>(`SELECT slug FROM ${table} WHERE id <> $1`, [exceptId]);
  return result.rows.map((row) => row.slug);
}

function markOf(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || "Д";
}

export async function updateStore(
  actorId: string,
  id: string,
  input: { name: string; ownerName: string; phone: string; email: string; about: string; image: string | null },
) {
  const name = input.name.trim();
  const ownerName = input.ownerName.trim();
  const about = input.about.trim() || `${name} дэлгүүр Brand Lyb дээр бараагаа зардаг.`;
  await withTx(async (client) => {
    const found = await client.query<{ owner_user_id: string }>("SELECT owner_user_id FROM stores WHERE id = $1", [id]);
    const store = found.rows[0];
    if (!store) throw notFound("Дэлгүүр олдсонгүй");
    const slug = uniqueSlug(name, await takenSlugs(client, "stores", id));
    await client.query(
      `UPDATE stores
       SET slug = $2, name = $3, mark = $4, owner_name = $5, phone = $6, email = $7, about = $8, image = $9
       WHERE id = $1`,
      [id, slug, name, markOf(name), ownerName, input.phone, input.email, about, input.image],
    );
    await client.query("UPDATE users SET name = $2, email = $3 WHERE id = $1", [store.owner_user_id, ownerName, input.email]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "store.update",
        entityType: "store",
        entityId: id,
        detail: `${name} дэлгүүрийн мэдээллийг шинэчиллээ`,
      },
      client,
    );
  });
}

export async function deleteStore(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ name: string; owner_user_id: string }>(
      "SELECT name, owner_user_id FROM stores WHERE id = $1",
      [id],
    );
    const store = found.rows[0];
    if (!store) throw notFound("Дэлгүүр олдсонгүй");
    const owner = await client.query<{ role: string }>("SELECT role FROM users WHERE id = $1", [store.owner_user_id]);
    await client.query("DELETE FROM products WHERE store_id = $1", [id]);
    await client.query("DELETE FROM stores WHERE id = $1", [id]);
    if (owner.rows[0]?.role === "store_admin") {
      await client.query("UPDATE activity_logs SET actor_user_id = NULL WHERE actor_user_id = $1", [store.owner_user_id]);
      await client.query("DELETE FROM users WHERE id = $1", [store.owner_user_id]);
    }
    await writeLog(
      {
        actorUserId: actorId,
        action: "store.delete",
        entityType: "store",
        entityId: id,
        detail: `${store.name} дэлгүүр, бараа болон дэлгүүрийн админыг устгалаа`,
      },
      client,
    );
  });
}

export async function updateUser(actorId: string, id: string, input: { name: string; email: string }) {
  const name = input.name.trim();
  await withTx(async (client) => {
    const found = await client.query("SELECT id FROM users WHERE id = $1", [id]);
    if (!found.rows[0]) throw notFound("Хэрэглэгч олдсонгүй");
    await client.query("UPDATE users SET name = $2, email = $3 WHERE id = $1", [id, name, input.email]);
    await client.query("UPDATE stores SET owner_name = $2, email = $3 WHERE owner_user_id = $1", [id, name, input.email]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "user.update",
        entityType: "user",
        entityId: id,
        detail: `${name} хэрэглэгчийн мэдээллийг шинэчиллээ`,
      },
      client,
    );
  });
}

export async function deleteUser(actorId: string, id: string) {
  if (actorId === id) throw new HttpError(400, "Өөрийгөө устгаж болохгүй");
  await withTx(async (client) => {
    const found = await client.query<{ name: string; role: string }>("SELECT name, role FROM users WHERE id = $1", [id]);
    const user = found.rows[0];
    if (!user) throw notFound("Хэрэглэгч олдсонгүй");
    if (user.role === "system_admin") {
      const count = await client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM users WHERE role = 'system_admin'",
      );
      if (Number(count.rows[0]?.count ?? 0) <= 1) throw new HttpError(400, "Сүүлийн системийн админыг устгаж болохгүй");
    }
    const store = await client.query<{ id: string }>("SELECT id FROM stores WHERE owner_user_id = $1", [id]);
    if (store.rows[0]) {
      await client.query("DELETE FROM products WHERE store_id = $1", [store.rows[0].id]);
      await client.query("DELETE FROM stores WHERE id = $1", [store.rows[0].id]);
    }
    await client.query("UPDATE activity_logs SET actor_user_id = NULL WHERE actor_user_id = $1", [id]);
    await client.query("DELETE FROM users WHERE id = $1", [id]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "user.delete",
        entityType: "user",
        entityId: id,
        detail: `${user.name} хэрэглэгчийг устгалаа`,
      },
      client,
    );
  });
}

export async function updateProduct(
  actorId: string,
  id: string,
  input: {
    name: string;
    price: string;
    category: string;
    description: string;
    brandSlug: string;
    verified: boolean;
    image: string | null;
  },
) {
  if (!categories.includes(input.category)) throw new HttpError(400, "Ангилал буруу байна");
  const price = formatPrice(input.price);
  if (!price) throw new HttpError(400, "Үнэ оруулна уу");
  const name = input.name.trim();
  await withTx(async (client) => {
    const found = await client.query("SELECT id FROM products WHERE id = $1", [id]);
    if (!found.rows[0]) throw notFound("Бараа олдсонгүй");
    const brand = await client.query<{ id: string; name: string }>("SELECT id, name FROM brands WHERE slug = $1", [
      input.brandSlug,
    ]);
    const chosen = brand.rows[0];
    if (!chosen) throw new HttpError(400, "Брэнд сонгоно уу");
    await client.query(
      `UPDATE products
       SET name = $2, price = $3, brand_id = $4, category = $5, description = $6, verified = $7, image = $8
       WHERE id = $1`,
      [id, name, price, chosen.id, input.category, input.description.trim(), input.verified, input.image],
    );
    await writeLog(
      {
        actorUserId: actorId,
        action: "product.update",
        entityType: "product",
        entityId: id,
        detail: `«${name}» барааг заслаа (${chosen.name}, ${price})`,
      },
      client,
    );
  });
}

export async function deleteProduct(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ name: string }>("SELECT name FROM products WHERE id = $1", [id]);
    const product = found.rows[0];
    if (!product) throw notFound("Бараа олдсонгүй");
    await client.query("DELETE FROM products WHERE id = $1", [id]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "product.delete",
        entityType: "product",
        entityId: id,
        detail: `«${product.name}» барааг устгалаа`,
      },
      client,
    );
  });
}

export async function updateBrand(
  actorId: string,
  id: string,
  input: { name: string; featuredWeek: string | null; image: string | null },
) {
  const name = input.name.trim();
  await withTx(async (client) => {
    const found = await client.query("SELECT id FROM brands WHERE id = $1", [id]);
    if (!found.rows[0]) throw notFound("Брэнд олдсонгүй");
    const slug = uniqueSlug(name, await takenSlugs(client, "brands", id));
    await client.query("UPDATE brands SET slug = $2, name = $3, featured_week = $4, image = $5 WHERE id = $1", [
      id,
      slug,
      name,
      input.featuredWeek,
      input.image,
    ]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "brand.update",
        entityType: "brand",
        entityId: id,
        detail: input.featuredWeek ? `${name} брэндийг заслаа · онцлох ${input.featuredWeek}` : `${name} брэндийг заслаа`,
      },
      client,
    );
  });
}

export async function deleteBrand(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ name: string }>("SELECT name FROM brands WHERE id = $1", [id]);
    const brand = found.rows[0];
    if (!brand) throw notFound("Брэнд олдсонгүй");
    await client.query("DELETE FROM products WHERE brand_id = $1", [id]);
    await client.query("DELETE FROM brands WHERE id = $1", [id]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "brand.delete",
        entityType: "brand",
        entityId: id,
        detail: `${brand.name} брэнд болон түүний барааг устгалаа`,
      },
      client,
    );
  });
}

export async function setFeaturedWeek(actorId: string, id: string, featuredWeek: string) {
  await withTx(async (client) => {
    const found = await client.query<{ name: string }>("SELECT name FROM brands WHERE id = $1", [id]);
    const brand = found.rows[0];
    if (!brand) throw notFound("Брэнд олдсонгүй");
    await client.query("UPDATE brands SET featured_week = $2 WHERE id = $1", [id, featuredWeek]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "brand.feature",
        entityType: "brand",
        entityId: id,
        detail: `${brand.name} брэндийг ${featuredWeek} долоо хоногт онцлов`,
      },
      client,
    );
  });
}

export async function clearFeatured(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ name: string; featured_week: string | null }>(
      "SELECT name, featured_week FROM brands WHERE id = $1",
      [id],
    );
    const brand = found.rows[0];
    if (!brand) throw notFound("Брэнд олдсонгүй");
    if (!brand.featured_week) return;
    await client.query("UPDATE brands SET featured_week = NULL WHERE id = $1", [id]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "brand.unfeature",
        entityType: "brand",
        entityId: id,
        detail: `${brand.name} брэндийг онцлохоос хаслаа`,
      },
      client,
    );
  });
}

export async function updateLog(actorId: string, id: string, detail: string) {
  await withTx(async (client) => {
    const found = await client.query("SELECT id FROM activity_logs WHERE id = $1", [id]);
    if (!found.rows[0]) throw notFound("Лог олдсонгүй");
    await client.query("UPDATE activity_logs SET detail = $2 WHERE id = $1", [id, detail]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "log.update",
        entityType: "log",
        entityId: id,
        detail: "Логын бичлэгийг заслаа",
      },
      client,
    );
  });
}

export async function deleteLog(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ detail: string }>("SELECT detail FROM activity_logs WHERE id = $1", [id]);
    const entry = found.rows[0];
    if (!entry) throw notFound("Лог олдсонгүй");
    await client.query("DELETE FROM activity_logs WHERE id = $1", [id]);
    const short = entry.detail.length > 80 ? `${entry.detail.slice(0, 80)}…` : entry.detail;
    await writeLog(
      {
        actorUserId: actorId,
        action: "log.delete",
        entityType: "log",
        entityId: id,
        detail: `Лог устгалаа: ${short}`,
      },
      client,
    );
  });
}
