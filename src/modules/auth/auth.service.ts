import bcrypt from "bcryptjs";
import { pool } from "../../db/pool";
import { writeLog } from "../../db/logs";
import { HttpError } from "../../http/errors";
import { uniqueSlug } from "../../lib/slug";
import { signToken } from "../../lib/token";
import type { AuthUser } from "../../types/auth";
import { nextStoreColor, storeForUser } from "../catalog/catalog.service";
import type { RegisterInput } from "./input";

function publicUser(row: { id: string; email: string; name: string; role: AuthUser["role"]; access: AuthUser["access"] }): AuthUser {
  return { id: row.id, email: row.email, name: row.name, role: row.role, access: row.access };
}

async function sessionFor(user: AuthUser) {
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  const store = user.role === "store_admin" ? await storeForUser(user.id).catch(() => null) : null;
  return { token, user, store };
}

export async function registerStore(input: RegisterInput) {
  const email = input.email.trim().toLowerCase();
  const existing = await pool.query("SELECT 1 FROM users WHERE email = $1", [email]);
  if (existing.rowCount) throw new HttpError(409, "Энэ и-мэйл бүртгэлтэй байна");

  const slugs = await pool.query<{ slug: string }>("SELECT slug FROM stores");
  const slug = uniqueSlug(input.storeName, slugs.rows.map((row) => row.slug));
  const color = await nextStoreColor();
  const phone = input.phone.replace(/[\s-]/g, "");
  const about = input.about.trim() || `${input.storeName.trim()} дэлгүүр Brand Lyb дээр бараагаа зардаг.`;
  const userId = crypto.randomUUID();
  const storeId = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(input.password, 10);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO users (id, email, password_hash, name, role)
       VALUES ($1, $2, $3, $4, 'store_admin')`,
      [userId, email, passwordHash, input.ownerName.trim()],
    );
    await client.query(
      `INSERT INTO stores (id, slug, name, mark, color, owner_name, phone, email, about, owner_user_id, bank_name, account_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        storeId,
        slug,
        input.storeName.trim(),
        input.storeName.trim().slice(0, 1).toUpperCase() || "Д",
        color,
        input.ownerName.trim(),
        phone,
        email,
        about,
        userId,
        input.bankName,
        input.accountNumber,
      ],
    );
    await writeLog(
      {
        actorUserId: userId,
        action: "store.register",
        entityType: "store",
        entityId: storeId,
        detail: `${input.storeName.trim()} дэлгүүр нээгдэж, ${input.ownerName.trim()} дэлгүүрийн админ болов`,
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

  const user: AuthUser = { id: userId, email, name: input.ownerName.trim(), role: "store_admin", access: "full" };
  return sessionFor(user);
}

export async function login(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase();
  const result = await pool.query<{
    id: string;
    email: string;
    name: string;
    role: AuthUser["role"];
    access: AuthUser["access"];
    password_hash: string;
  }>("SELECT id, email, name, role, access, password_hash FROM users WHERE email = $1", [email]);
  const row = result.rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new HttpError(401, "И-мэйл эсвэл нууц үг буруу");
  }
  const user = publicUser(row);
  await writeLog({
    actorUserId: user.id,
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
    detail: `${user.name} нэвтэрлээ (${user.role === "system_admin" ? "системийн админ" : "дэлгүүрийн админ"})`,
  });
  return sessionFor(user);
}

export async function logout(user: AuthUser) {
  await writeLog({
    actorUserId: user.id,
    action: "auth.logout",
    entityType: "user",
    entityId: user.id,
    detail: `${user.name} гарлаа`,
  });
}

export async function sessionOf(user: AuthUser) {
  const store = user.role === "store_admin" ? await storeForUser(user.id).catch(() => null) : null;
  return { user, store };
}
