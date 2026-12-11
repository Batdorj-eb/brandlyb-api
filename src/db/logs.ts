import type { PoolClient } from "pg";
import { pool } from "./pool";

type LogInput = {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  detail: string;
};

export async function writeLog(input: LogInput, client?: PoolClient) {
  const db = client ?? pool;
  await db.query(
    `INSERT INTO activity_logs (id, actor_user_id, action, entity_type, entity_id, detail)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [crypto.randomUUID(), input.actorUserId, input.action, input.entityType, input.entityId ?? null, input.detail],
  );
}
