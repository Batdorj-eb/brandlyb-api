import type { RequestHandler } from "express";
import { pool } from "../db/pool";
import { asyncHandler } from "../http/asyncHandler";
import { HttpError } from "../http/errors";
import { readToken } from "../lib/token";
import type { Access, AuthUser, Role } from "../types/auth";

export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.header("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!token) throw new HttpError(401, "Нэвтрэх шаардлагатай");
  const payload = readToken(token);
  const result = await pool.query<{ id: string; email: string; name: string; role: Role; access: Access }>(
    "SELECT id, email, name, role, access FROM users WHERE id = $1",
    [payload.sub],
  );
  const row = result.rows[0];
  if (!row) throw new HttpError(401, "Нэвтрэлт хүчингүй");
  const auth: AuthUser = { id: row.id, email: row.email, name: row.name, role: row.role, access: row.access };
  req.auth = auth;
  next();
});

export const requireWrite: RequestHandler = (req, _res, next) => {
  if (req.auth?.access === "readonly") {
    next(new HttpError(403, "Энэ эрх зөвхөн уншина"));
    return;
  }
  next();
};

export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (req.auth?.role !== role) {
      next(new HttpError(403, "Энэ хэсэгт хандах эрхгүй"));
      return;
    }
    next();
  };
}
