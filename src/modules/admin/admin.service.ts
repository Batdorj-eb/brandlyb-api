import bcrypt from "bcryptjs";
import type { PoolClient } from "pg";
import { pool } from "../../db/pool";
import { writeLog } from "../../db/logs";
import { HttpError, notFound } from "../../http/errors";
import { assertCategory, categoryTreeSql } from "../../lib/categories";
import { formatPrice } from "../../lib/price";
import { deleteFeaturedFor, saveFeaturedRange, type FeatureKind } from "../../lib/featured";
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

export function listUsers(page: number, role?: "system_admin" | "store_admin") {
  const params = role ? [role] : [];
  const where = role ? "WHERE role = $1" : "";
  const limit = role ? "$2" : "$1";
  const offset = role ? "$3" : "$2";
  return paged(
    `SELECT count(*)::text AS count FROM users ${where}`,
    `SELECT u.id, u.name, u.email, u.role, u.access, u.created_at, s.name AS store_name
     FROM users u
     LEFT JOIN stores s ON s.owner_user_id = u.id
     ${role ? "WHERE u.role = $1" : ""}
     ORDER BY u.created_at DESC
     LIMIT ${limit} OFFSET ${offset}`,
    page,
    (row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      access: row.access,
      storeName: row.store_name,
      createdAt: row.created_at.toISOString(),
    }),
    params,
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
    `SELECT b.id, b.slug, b.name, b.image, b.created_at,
            to_char(f.featured_from, 'YYYY-MM-DD') AS featured_from,
            to_char(f.featured_until, 'YYYY-MM-DD') AS featured_until,
            COALESCE((
              SELECT string_agg(DISTINCT s.name, ', ' ORDER BY s.name)
              FROM products p
              JOIN stores s ON s.id = p.store_id
              WHERE p.brand_id = b.id
            ), '') AS store_names
     FROM brands b
     LEFT JOIN featured f ON f.kind = 'brand' AND f.target_id = b.id
     ORDER BY b.name ASC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      storeNames: row.store_names,
      featuredFrom: row.featured_from,
      featuredUntil: row.featured_until,
      image: row.image,
      createdAt: row.created_at.toISOString(),
    }),
  );
}

const featuredFrom = `FROM featured f
     LEFT JOIN products p ON f.kind = 'product' AND p.id = f.target_id
     LEFT JOIN brands b ON f.kind = 'brand' AND b.id = f.target_id
     LEFT JOIN stores s ON f.kind = 'store' AND s.id = f.target_id
     WHERE COALESCE(p.name, b.name, s.name) IS NOT NULL`;

export function listFeatured(page: number) {
  return paged(
    `SELECT count(*)::text AS count ${featuredFrom}`,
    `SELECT f.id, f.kind, f.target_id,
            COALESCE(p.name, b.name, s.name) AS name,
            CASE f.kind
              WHEN 'product' THEN '/products/' || p.id
              WHEN 'brand' THEN '/brands/' || b.slug
              ELSE '/shops/' || s.slug
            END AS href,
            to_char(f.featured_from, 'YYYY-MM-DD') AS featured_from,
            to_char(f.featured_until, 'YYYY-MM-DD') AS featured_until
     ${featuredFrom}
     ORDER BY f.featured_from DESC, name ASC
     LIMIT $1 OFFSET $2`,
    page,
    (row) => ({
      id: row.id,
      kind: row.kind,
      targetId: row.target_id,
      name: row.name,
      href: row.href,
      featuredFrom: row.featured_from,
      featuredUntil: row.featured_until,
    }),
  );
}

export async function listFeaturedOptions(kind: FeatureKind, query: string) {
  const like = `%${query.replace(/[%_]/g, "")}%`;
  if (kind === "product") {
    const rows = await pool.query<{ id: string; name: string; detail: string; image: string | null }>(
      `SELECT p.id, p.name, s.name AS detail, p.image
       FROM products p
       JOIN stores s ON s.id = p.store_id
       WHERE p.name ILIKE $1
       ORDER BY p.name ASC
       LIMIT 30`,
      [like],
    );
    return { items: rows.rows };
  }
  if (kind === "brand") {
    const rows = await pool.query<{ id: string; name: string; detail: string; image: string | null }>(
      `SELECT id, name, '' AS detail, image FROM brands WHERE name ILIKE $1 ORDER BY name ASC LIMIT 30`,
      [like],
    );
    return { items: rows.rows };
  }
  const rows = await pool.query<{ id: string; name: string; detail: string; image: string | null }>(
    `SELECT id, name, owner_name AS detail, image FROM stores WHERE name ILIKE $1 ORDER BY name ASC LIMIT 30`,
    [like],
  );
  return { items: rows.rows };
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

async function assertFullAdminRemains(client: PoolClient, excludingId: string) {
  const count = await client.query<{ count: string }>(
    "SELECT count(*)::text AS count FROM users WHERE role = 'system_admin' AND access = 'full' AND id <> $1",
    [excludingId],
  );
  if (Number(count.rows[0]?.count ?? 0) < 1) {
    throw new HttpError(400, "Сүүлийн бүтэн эрхийн админыг хасаж болохгүй");
  }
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
    await removeStoreFeatured(client, id);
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

export async function createSystemAdmin(
  actorId: string,
  input: { name: string; email: string; password: string; access: "full" | "readonly" },
) {
  const existing = await pool.query("SELECT 1 FROM users WHERE email = $1", [input.email]);
  if (existing.rowCount) throw new HttpError(409, "Энэ и-мэйл бүртгэлтэй байна");
  const id = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(input.password, 10);
  await withTx(async (client) => {
    await client.query(
      `INSERT INTO users (id, email, password_hash, name, role, access)
       VALUES ($1, $2, $3, $4, 'system_admin', $5)`,
      [id, input.email, passwordHash, input.name, input.access],
    );
    await writeLog(
      {
        actorUserId: actorId,
        action: "user.create",
        entityType: "user",
        entityId: id,
        detail: `${input.name} системийн админ үүслээ (${input.access === "full" ? "бүтэн эрх" : "зөвхөн унших"})`,
      },
      client,
    );
  });
}

export async function updateUser(
  actorId: string,
  id: string,
  input: { name: string; email: string; access?: "full" | "readonly" },
) {
  const name = input.name.trim();
  await withTx(async (client) => {
    const found = await client.query<{ role: string; access: string }>("SELECT role, access FROM users WHERE id = $1", [id]);
    const current = found.rows[0];
    if (!current) throw notFound("Хэрэглэгч олдсонгүй");
    if (input.access && current.role === "system_admin" && input.access !== current.access) {
      if (current.access === "full" && input.access === "readonly") await assertFullAdminRemains(client, id);
      await client.query("UPDATE users SET name = $2, email = $3, access = $4 WHERE id = $1", [id, name, input.email, input.access]);
    } else {
      await client.query("UPDATE users SET name = $2, email = $3 WHERE id = $1", [id, name, input.email]);
    }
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
    const found = await client.query<{ name: string; role: string; access: string }>(
      "SELECT name, role, access FROM users WHERE id = $1",
      [id],
    );
    const user = found.rows[0];
    if (!user) throw notFound("Хэрэглэгч олдсонгүй");
    if (user.role === "system_admin" && user.access === "full") await assertFullAdminRemains(client, id);
    const store = await client.query<{ id: string }>("SELECT id FROM stores WHERE owner_user_id = $1", [id]);
    if (store.rows[0]) {
      await removeStoreFeatured(client, store.rows[0].id);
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
  await assertCategory(input.category);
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
    await deleteFeaturedFor(client, "product", [id]);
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
  input: { name: string; featuredFrom: string | null; featuredUntil: string | null; image: string | null },
) {
  const name = input.name.trim();
  await withTx(async (client) => {
    const found = await client.query("SELECT id FROM brands WHERE id = $1", [id]);
    if (!found.rows[0]) throw notFound("Брэнд олдсонгүй");
    const slug = uniqueSlug(name, await takenSlugs(client, "brands", id));
    await client.query("UPDATE brands SET slug = $2, name = $3, image = $4 WHERE id = $1", [id, slug, name, input.image]);
    await saveFeaturedRange(client, "brand", id, input.featuredFrom, input.featuredUntil);
    await writeLog(
      {
        actorUserId: actorId,
        action: "brand.update",
        entityType: "brand",
        entityId: id,
        detail: input.featuredFrom ? `${name} брэндийг заслаа · онцлох ${input.featuredFrom} – ${input.featuredUntil}` : `${name} брэндийг заслаа`,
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
    const products = await client.query<{ id: string }>("SELECT id FROM products WHERE brand_id = $1", [id]);
    await deleteFeaturedFor(client, "product", products.rows.map((row) => row.id));
    await deleteFeaturedFor(client, "brand", [id]);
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

const kindLabel: Record<FeatureKind, string> = { product: "бараа", brand: "брэнд", store: "дэлгүүр" };

async function targetName(client: PoolClient, kind: FeatureKind, targetId: string) {
  const sql =
    kind === "product"
      ? "SELECT name FROM products WHERE id = $1"
      : kind === "brand"
        ? "SELECT name FROM brands WHERE id = $1"
        : "SELECT name FROM stores WHERE id = $1";
  const found = await client.query<{ name: string }>(sql, [targetId]);
  const row = found.rows[0];
  if (!row) throw new HttpError(400, "Жагсаалтаас сонгоно уу");
  return row.name;
}

async function removeStoreFeatured(client: PoolClient, storeId: string) {
  const products = await client.query<{ id: string }>("SELECT id FROM products WHERE store_id = $1", [storeId]);
  await deleteFeaturedFor(client, "product", products.rows.map((row) => row.id));
  await deleteFeaturedFor(client, "store", [storeId]);
}

export async function createFeatured(
  actorId: string,
  input: { kind: FeatureKind; targetId: string; featuredFrom: string; featuredUntil: string },
) {
  await withTx(async (client) => {
    const name = await targetName(client, input.kind, input.targetId);
    const existing = await client.query<{ id: string }>(
      "SELECT id FROM featured WHERE kind = $1 AND target_id = $2",
      [input.kind, input.targetId],
    );
    if (existing.rows[0]) {
      await client.query("UPDATE featured SET featured_from = $2, featured_until = $3 WHERE id = $1", [
        existing.rows[0].id,
        input.featuredFrom,
        input.featuredUntil,
      ]);
    } else {
      await client.query(
        "INSERT INTO featured (id, kind, target_id, featured_from, featured_until) VALUES ($1, $2, $3, $4, $5)",
        [crypto.randomUUID(), input.kind, input.targetId, input.featuredFrom, input.featuredUntil],
      );
    }
    await writeLog(
      {
        actorUserId: actorId,
        action: "featured.save",
        entityType: input.kind,
        entityId: input.targetId,
        detail: `${name} ${kindLabel[input.kind]} ${input.featuredFrom} – ${input.featuredUntil} хугацаанд онцлов`,
      },
      client,
    );
  });
}

export async function updateFeatured(
  actorId: string,
  id: string,
  input: { kind: FeatureKind; targetId: string; featuredFrom: string; featuredUntil: string },
) {
  await withTx(async (client) => {
    const found = await client.query("SELECT id FROM featured WHERE id = $1", [id]);
    if (!found.rows[0]) throw notFound("Онцлох мөр олдсонгүй");
    const name = await targetName(client, input.kind, input.targetId);
    const clash = await client.query<{ id: string }>(
      "SELECT id FROM featured WHERE kind = $1 AND target_id = $2 AND id <> $3",
      [input.kind, input.targetId, id],
    );
    if (clash.rows[0]) throw new HttpError(400, "Энэ зүйл аль хэдийн онцлогдсон");
    await client.query(
      "UPDATE featured SET kind = $2, target_id = $3, featured_from = $4, featured_until = $5 WHERE id = $1",
      [id, input.kind, input.targetId, input.featuredFrom, input.featuredUntil],
    );
    await writeLog(
      {
        actorUserId: actorId,
        action: "featured.save",
        entityType: input.kind,
        entityId: input.targetId,
        detail: `${name} ${kindLabel[input.kind]} ${input.featuredFrom} – ${input.featuredUntil} хугацаанд онцлов`,
      },
      client,
    );
  });
}

export async function clearFeatured(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ kind: FeatureKind; target_id: string }>(
      "SELECT kind, target_id FROM featured WHERE id = $1",
      [id],
    );
    const row = found.rows[0];
    if (!row) return;
    const name = await targetName(client, row.kind, row.target_id);
    await client.query("DELETE FROM featured WHERE id = $1", [id]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "featured.clear",
        entityType: row.kind,
        entityId: row.target_id,
        detail: `${name} ${kindLabel[row.kind]} онцлохоос хаслаа`,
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

const maxCategoryDepth = 4;

type CategoryRow = {
  id: string;
  name: string;
  parent_id: string | null;
  depth: number;
  product_count: string;
};

export async function listCategories() {
  const result = await pool.query<CategoryRow>(
    `${categoryTreeSql}
     SELECT tree.id, tree.name, tree.parent_id, tree.depth,
            (SELECT count(*)::text FROM products WHERE category = tree.name) AS product_count
     FROM tree
     ORDER BY tree.ord`,
  );
  return {
    items: result.rows.map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parent_id,
      depth: row.depth,
      productCount: Number(row.product_count),
    })),
  };
}

export async function createCategory(actorId: string, input: { name: string; parentId: string | null }) {
  const name = input.name.trim();
  await withTx(async (client) => {
    await assertParentFits(client, input.parentId, 0);
    const sort = await nextSort(client, input.parentId);
    const id = crypto.randomUUID();
    try {
      await client.query(
        "INSERT INTO categories (id, name, parent_id, sort_order) VALUES ($1, $2, $3, $4)",
        [id, name, input.parentId, sort],
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new HttpError(409, "Энэ ангилал байна");
      throw error;
    }
    await writeLog(
      {
        actorUserId: actorId,
        action: "category.create",
        entityType: "category",
        entityId: id,
        detail: `«${name}» ангилал нэмлээ`,
      },
      client,
    );
  });
}

export async function updateCategory(
  actorId: string,
  id: string,
  input: { name: string; parentId: string | null },
) {
  const name = input.name.trim();
  await withTx(async (client) => {
    const found = await client.query<{ name: string }>("SELECT name FROM categories WHERE id = $1", [id]);
    const current = found.rows[0];
    if (!current) throw notFound("Ангилал олдсонгүй");
    if (input.parentId === id) throw new HttpError(400, "Ангиллыг өөртөө хамааруулж болохгүй");
    const descendants = await descendantIds(client, id);
    if (input.parentId && descendants.has(input.parentId)) {
      throw new HttpError(400, "Ангиллыг өөрийн дэд ангилал дотор оруулж болохгүй");
    }
    const height = await subtreeHeight(client, id);
    await assertParentFits(client, input.parentId, height);
    try {
      await client.query("UPDATE categories SET name = $2, parent_id = $3 WHERE id = $1", [id, name, input.parentId]);
    } catch (error) {
      if (isUniqueViolation(error)) throw new HttpError(409, "Энэ ангилал байна");
      throw error;
    }
    if (current.name !== name) {
      await client.query("UPDATE products SET category = $2 WHERE category = $1", [current.name, name]);
    }
    await writeLog(
      {
        actorUserId: actorId,
        action: "category.update",
        entityType: "category",
        entityId: id,
        detail: `«${name}» ангиллыг шинэчиллээ`,
      },
      client,
    );
  });
}

export async function deleteCategory(actorId: string, id: string) {
  await withTx(async (client) => {
    const found = await client.query<{ name: string }>("SELECT name FROM categories WHERE id = $1", [id]);
    const current = found.rows[0];
    if (!current) throw notFound("Ангилал олдсонгүй");
    const children = await client.query("SELECT 1 FROM categories WHERE parent_id = $1 LIMIT 1", [id]);
    if (children.rowCount) throw new HttpError(400, "Эхлээд дэд ангиллыг устгана уу");
    const products = await client.query("SELECT 1 FROM products WHERE category = $1 LIMIT 1", [current.name]);
    if (products.rowCount) throw new HttpError(400, "Энэ ангилалд бараа байна");
    await client.query("DELETE FROM categories WHERE id = $1", [id]);
    await writeLog(
      {
        actorUserId: actorId,
        action: "category.delete",
        entityType: "category",
        entityId: id,
        detail: `«${current.name}» ангиллыг устгалаа`,
      },
      client,
    );
  });
}

async function assertParentFits(client: PoolClient, parentId: string | null, extraDepth: number) {
  if (!parentId) {
    if (extraDepth > maxCategoryDepth) throw new HttpError(400, "Ангилал хэт гүн байна");
    return;
  }
  const parent = await client.query("SELECT id FROM categories WHERE id = $1", [parentId]);
  if (!parent.rowCount) throw new HttpError(400, "Эцэг ангилал олдсонгүй");
  const depth = await nodeDepth(client, parentId);
  if (depth + 1 + extraDepth > maxCategoryDepth) throw new HttpError(400, "Ангилал хэт гүн байна");
}

async function nodeDepth(client: PoolClient, id: string) {
  const result = await client.query<{ depth: number }>(
    `WITH RECURSIVE up AS (
       SELECT id, parent_id FROM categories WHERE id = $1
       UNION ALL
       SELECT c.id, c.parent_id FROM categories c JOIN up ON c.id = up.parent_id
     )
     SELECT (count(*) - 1)::int AS depth FROM up`,
    [id],
  );
  return Number(result.rows[0]?.depth ?? 0);
}

async function subtreeHeight(client: PoolClient, id: string) {
  const result = await client.query<{ height: number }>(
    `WITH RECURSIVE down AS (
       SELECT id, 0 AS height FROM categories WHERE id = $1
       UNION ALL
       SELECT c.id, down.height + 1 FROM categories c JOIN down ON c.parent_id = down.id
     )
     SELECT max(height)::int AS height FROM down`,
    [id],
  );
  return Number(result.rows[0]?.height ?? 0);
}

async function descendantIds(client: PoolClient, id: string) {
  const result = await client.query<{ id: string }>(
    `WITH RECURSIVE down AS (
       SELECT id FROM categories WHERE parent_id = $1
       UNION ALL
       SELECT c.id FROM categories c JOIN down ON c.parent_id = down.id
     )
     SELECT id FROM down`,
    [id],
  );
  return new Set(result.rows.map((row) => row.id));
}

async function nextSort(client: PoolClient, parentId: string | null) {
  const result = await client.query<{ sort: number }>(
    "SELECT COALESCE(MAX(sort_order), 0)::int + 1 AS sort FROM categories WHERE parent_id IS NOT DISTINCT FROM $1",
    [parentId],
  );
  return Number(result.rows[0]?.sort ?? 1);
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: string }).code === "23505";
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
