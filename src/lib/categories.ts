import type { PoolClient } from "pg";
import { pool } from "../db/pool";
import { HttpError } from "../http/errors";

export const storeColors = ["#ea580c", "#db2777", "#7c3aed", "#2563eb", "#059669", "#dc2626", "#0284c7", "#ca8a04"];

const categoryTreeSql = `
  WITH RECURSIVE tree AS (
    SELECT id, name, parent_id, sort_order, 0 AS depth,
           lpad(sort_order::text, 6, '0') || id AS ord
    FROM categories
    WHERE parent_id IS NULL
    UNION ALL
    SELECT c.id, c.name, c.parent_id, c.sort_order, tree.depth + 1,
           tree.ord || '/' || lpad(c.sort_order::text, 6, '0') || c.id
    FROM categories c
    JOIN tree ON c.parent_id = tree.id
  )
`;

export async function categoryNames() {
  const result = await pool.query<{ name: string }>(`${categoryTreeSql} SELECT name FROM tree ORDER BY ord`);
  return result.rows.map((row) => row.name);
}

export async function assertCategory(name: string, client: PoolClient | typeof pool = pool) {
  const found = await client.query("SELECT 1 FROM categories WHERE name = $1", [name]);
  if (!found.rowCount) throw new HttpError(400, "Ангилал буруу байна");
}

export { categoryTreeSql };
