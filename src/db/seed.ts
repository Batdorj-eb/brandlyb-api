import bcrypt from "bcryptjs";
import { pool } from "./pool";
import { writeLog } from "./logs";

async function seed() {
  const existing = await pool.query("SELECT id FROM users WHERE email = $1", ["admin@brandlyb.mn"]);
  if (existing.rows[0]) {
    console.log("system admin already exists");
    return;
  }

  const adminHash = await bcrypt.hash("admin123", 10);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO users (id, email, password_hash, name, role)
       VALUES ('u-admin', 'admin@brandlyb.mn', $1, 'Системийн админ', 'system_admin')`,
      [adminHash],
    );
    await writeLog(
      {
        actorUserId: "u-admin",
        action: "system.seed",
        entityType: "system",
        entityId: null,
        detail: "Системийн админ хэрэглэгчийг үүсгэлээ",
      },
      client,
    );
    await client.query("COMMIT");
    console.log("system admin created");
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
