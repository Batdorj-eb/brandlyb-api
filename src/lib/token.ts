import jwt from "jsonwebtoken";
import { config } from "../config";
import { HttpError } from "../http/errors";
import type { Role } from "../types/auth";

export type TokenPayload = {
  sub: string;
  role: Role;
  email: string;
};

export function signToken(payload: TokenPayload) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
}

export function readToken(token: string): TokenPayload {
  try {
    const value = jwt.verify(token, config.jwtSecret);
    if (typeof value === "string" || typeof value.sub !== "string") {
      throw new Error("bad token");
    }
    if (value.role !== "system_admin" && value.role !== "store_admin") {
      throw new Error("bad role");
    }
    if (typeof value.email !== "string") throw new Error("bad email");
    return { sub: value.sub, role: value.role, email: value.email };
  } catch {
    throw new HttpError(401, "Нэвтрэлт хүчингүй");
  }
}
