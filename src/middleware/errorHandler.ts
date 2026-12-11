import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../http/errors";

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: "Хаяг олдсонгүй" });
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: error.message,
      ...(error.details.length ? { details: error.details } : {}),
    });
    return;
  }

  if (isUniqueViolation(error)) {
    res.status(409).json({ error: "Энэ мэдээлэл аль хэдийн бүртгэлтэй" });
    return;
  }

  if (isDatabaseConnectionError(error)) {
    console.error(error);
    res.status(503).json({ error: "Өгөгдлийн сантай холбогдож чадсангүй" });
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Серверийн алдаа гарлаа" });
}

const databaseCodes = new Set(["28P01", "28000", "3D000", "57P03", "ECONNREFUSED", "ENOTFOUND"]);

function isDatabaseConnectionError(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && databaseCodes.has(String(error.code));
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}
