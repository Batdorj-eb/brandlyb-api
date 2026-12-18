import type { PoolClient } from "pg";

export type FeatureKind = "product" | "brand" | "store";

export async function saveFeaturedRange(
  client: PoolClient,
  kind: FeatureKind,
  targetId: string,
  from: string | null,
  until: string | null,
) {
  if (!from || !until) {
    await client.query("DELETE FROM featured WHERE kind = $1 AND target_id = $2", [kind, targetId]);
    return;
  }
  await client.query(
    `INSERT INTO featured (id, kind, target_id, featured_from, featured_until)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (kind, target_id)
     DO UPDATE SET featured_from = EXCLUDED.featured_from, featured_until = EXCLUDED.featured_until`,
    [crypto.randomUUID(), kind, targetId, from, until],
  );
}

export async function deleteFeaturedFor(client: PoolClient, kind: FeatureKind, targetIds: string[]) {
  if (targetIds.length === 0) return;
  await client.query("DELETE FROM featured WHERE kind = $1 AND target_id = ANY($2::text[])", [kind, targetIds]);
}
