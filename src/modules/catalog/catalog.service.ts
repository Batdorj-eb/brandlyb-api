import type { PoolClient } from "pg";
import { pool } from "../../db/pool";
import { writeLog } from "../../db/logs";
import { HttpError, notFound } from "../../http/errors";
import { assertCategory, categoryNames, storeColors } from "../../lib/categories";
import { formatPrice } from "../../lib/price";
import { uniqueSlug } from "../../lib/slug";
import { currentWeek } from "../../lib/week";

export type PublicStore = {
  slug: string;
  name: string;
  mark: string;
  color: string;
  owner: string;
  phone: string;
  email: string;
  about: string;
  image: string | null;
  bankName: string;
  accountNumber: string;
};

export type PublicBrand = {
  slug: string;
  name: string;
  featuredWeek: string | null;
  image: string | null;
};

export type PublicProduct = {
  id: string;
  name: string;
  price: string;
  storeSlug: string;
  brandSlug: string;
  category: string;
  description: string;
  verified: boolean;
  image: string | null;
};

type StoreRow = {
  id: string;
  slug: string;
  name: string;
  mark: string;
  color: string;
  owner_name: string;
  phone: string;
  email: string;
  about: string;
  image: string | null;
  bank_name: string;
  account_number: string;
};

function mapStore(row: StoreRow): PublicStore {
  return {
    slug: row.slug,
    name: row.name,
    mark: row.mark,
    color: row.color,
    owner: row.owner_name,
    phone: row.phone,
    email: row.email,
    about: row.about,
    image: row.image,
    bankName: row.bank_name,
    accountNumber: row.account_number,
  };
}

const storeColumns = "id, slug, name, mark, color, owner_name, phone, email, about, image, bank_name, account_number";

export async function getCatalog() {
  const [stores, brands, products] = await Promise.all([
    pool.query<StoreRow>(
      `SELECT ${storeColumns} FROM stores ORDER BY created_at ASC`,
    ),
    pool.query<{ slug: string; name: string; featured_week: string | null; image: string | null }>(
      "SELECT slug, name, featured_week, image FROM brands ORDER BY name ASC",
    ),
    pool.query<{
      id: string;
      name: string;
      price: string;
      store_slug: string;
      brand_slug: string;
      category: string;
      description: string;
      verified: boolean;
      image: string | null;
    }>(
      `SELECT p.id, p.name, p.price, s.slug AS store_slug, b.slug AS brand_slug,
              p.category, p.description, p.verified, p.image
       FROM products p
       JOIN stores s ON s.id = p.store_id
       JOIN brands b ON b.id = p.brand_id
       ORDER BY p.created_at DESC`,
    ),
  ]);

  return {
    currentWeek: currentWeek(),
    categories: await categoryNames(),
    stores: stores.rows.map(mapStore),
    brands: brands.rows.map((row) => ({
      slug: row.slug,
      name: row.name,
      featuredWeek: row.featured_week,
      image: row.image,
    })),
    products: products.rows.map((row) => ({
      id: row.id,
      name: row.name,
      price: row.price,
      storeSlug: row.store_slug,
      brandSlug: row.brand_slug,
      category: row.category,
      description: row.description,
      verified: row.verified,
      image: row.image,
    })),
  };
}

export async function storeForUser(userId: string) {
  const result = await pool.query<StoreRow>(
    `SELECT ${storeColumns} FROM stores WHERE owner_user_id = $1`,
    [userId],
  );
  const row = result.rows[0];
  if (!row) throw notFound("Дэлгүүр олдсонгүй");
  return { id: row.id, ...mapStore(row) };
}

export async function updateStore(
  userId: string,
  input: {
    name: string;
    ownerName: string;
    phone: string;
    about: string;
    image: string | null;
    bankName: string;
    accountNumber: string;
  },
) {
  const store = await storeForUser(userId);
  const about = input.about.trim() || `${input.name.trim()} дэлгүүр Brand Lyb дээр бараагаа зардаг.`;
  const mark = input.name.trim().slice(0, 1).toUpperCase() || "Д";
  const phone = input.phone.replace(/[\s-]/g, "");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE stores
       SET name = $2, mark = $3, owner_name = $4, phone = $5, about = $6, image = $7, bank_name = $8, account_number = $9
       WHERE id = $1`,
      [store.id, input.name.trim(), mark, input.ownerName.trim(), phone, about, input.image, input.bankName, input.accountNumber],
    );
    await writeLog(
      {
        actorUserId: userId,
        action: "store.update",
        entityType: "store",
        entityId: store.id,
        detail: `${input.name.trim()} дэлгүүрийн мэдээллийг шинэчиллээ`,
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
  return storeForUser(userId);
}

type NewProduct = {
  name: string;
  price: string;
  category: string;
  description: string;
  brandSlug: string;
  newBrandName: string;
  featureThisWeek: boolean;
  image: string | null;
  newBrandImage: string | null;
};

export async function createProduct(userId: string, input: NewProduct) {
  await assertCategory(input.category);
  const price = formatPrice(input.price);
  if (!price) throw new HttpError(400, "Үнэ оруулна уу");
  const store = await storeForUser(userId);
  const week = currentWeek();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const brand = await resolveBrand(client, userId, input, week);
    const id = crypto.randomUUID();
    await client.query(
      `INSERT INTO products (id, name, price, store_id, brand_id, category, description, verified, image)
       VALUES ($1, $2, $3, $4, $5, $6, $7, false, $8)`,
      [id, input.name.trim(), price, store.id, brand.id, input.category, input.description.trim(), input.image],
    );
    await writeLog(
      {
        actorUserId: userId,
        action: "product.create",
        entityType: "product",
        entityId: id,
        detail: `${store.name}: «${input.name.trim()}» бараа нэмлээ (${brand.name}, ${price})`,
      },
      client,
    );
    await client.query("COMMIT");
    return {
      id,
      name: input.name.trim(),
      price,
      storeSlug: store.slug,
      brandSlug: brand.slug,
      category: input.category,
      description: input.description.trim(),
      verified: false,
      image: input.image,
    } satisfies PublicProduct;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function resolveBrand(client: PoolClient, userId: string, input: NewProduct, week: string) {
  const newName = input.newBrandName.trim();
  if (newName) {
    const taken = await client.query<{ slug: string }>("SELECT slug FROM brands");
    const slug = uniqueSlug(newName, taken.rows.map((row) => row.slug));
    const id = crypto.randomUUID();
    const featured = input.featureThisWeek ? week : null;
    await client.query(
      "INSERT INTO brands (id, slug, name, featured_week, image) VALUES ($1, $2, $3, $4, $5)",
      [id, slug, newName, featured, input.newBrandImage],
    );
    await writeLog(
      {
        actorUserId: userId,
        action: "brand.create",
        entityType: "brand",
        entityId: id,
        detail: `${newName} брэндийг бүртгэлээ`,
      },
      client,
    );
    if (featured) {
      await writeLog(
        {
          actorUserId: userId,
          action: "brand.feature",
          entityType: "brand",
          entityId: id,
          detail: `${newName} брэндийг ${featured} долоо хоногт нүүрэнд онцлов`,
        },
        client,
      );
    }
    return { id, slug, name: newName };
  }

  const existing = await client.query<{ id: string; slug: string; name: string; featured_week: string | null }>(
    "SELECT id, slug, name, featured_week FROM brands WHERE slug = $1",
    [input.brandSlug],
  );
  const brand = existing.rows[0];
  if (!brand) throw new HttpError(400, "Брэнд сонгоно уу");
  if (input.featureThisWeek && brand.featured_week !== week) {
    await client.query("UPDATE brands SET featured_week = $2 WHERE id = $1", [brand.id, week]);
    await writeLog(
      {
        actorUserId: userId,
        action: "brand.feature",
        entityType: "brand",
        entityId: brand.id,
        detail: `${brand.name} брэндийг ${week} долоо хоногт нүүрэнд онцлов`,
      },
      client,
    );
  }
  return brand;
}

export async function verifyProduct(actorUserId: string, productId: string) {
  const found = await pool.query<{ id: string; name: string; verified: boolean }>(
    "SELECT id, name, verified FROM products WHERE id = $1",
    [productId],
  );
  const product = found.rows[0];
  if (!product) throw notFound("Бараа олдсонгүй");
  if (product.verified) return;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE products SET verified = true WHERE id = $1", [productId]);
    await writeLog(
      {
        actorUserId,
        action: "product.verify",
        entityType: "product",
        entityId: productId,
        detail: `«${product.name}» барааг authentic гэж баталлаа`,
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
}

export async function overview() {
  const [stores, products, users, logs] = await Promise.all([
    pool.query<{ count: string }>("SELECT count(*)::text AS count FROM stores"),
    pool.query<{ count: string }>("SELECT count(*)::text AS count FROM products"),
    pool.query<{ count: string }>("SELECT count(*)::text AS count FROM users"),
    pool.query<{
      id: string;
      action: string;
      detail: string;
      created_at: Date;
      actor_name: string | null;
      actor_email: string | null;
      actor_role: string | null;
    }>(
      `SELECT l.id, l.action, l.detail, l.created_at, u.name AS actor_name, u.email AS actor_email, u.role AS actor_role
       FROM activity_logs l
       LEFT JOIN users u ON u.id = l.actor_user_id
       ORDER BY l.created_at DESC
       LIMIT 80`,
    ),
  ]);

  return {
    counts: {
      stores: Number(stores.rows[0]?.count ?? 0),
      products: Number(products.rows[0]?.count ?? 0),
      users: Number(users.rows[0]?.count ?? 0),
    },
    logs: logs.rows.map((row) => ({
      id: row.id,
      action: row.action,
      detail: row.detail,
      createdAt: row.created_at.toISOString(),
      actorName: row.actor_name,
      actorEmail: row.actor_email,
      actorRole: row.actor_role,
    })),
  };
}

export async function nextStoreColor() {
  const result = await pool.query<{ count: string }>("SELECT count(*)::text AS count FROM stores");
  const count = Number(result.rows[0]?.count ?? 0);
  return storeColors[count % storeColors.length];
}
