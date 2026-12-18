import { HttpError } from "../../http/errors";
import { readImage } from "../../lib/image";
import type { HomePromo } from "./home.service";

function record(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "Оруулсан мэдээлэл буруу байна");
  }
  return body as Record<string, unknown>;
}

function requireText(value: unknown, message: string, max: number) {
  const next = typeof value === "string" ? value.trim() : "";
  if (!next || next.length > max) throw new HttpError(400, message);
  return next;
}

function readHref(value: unknown) {
  const href = typeof value === "string" ? value.trim() : "";
  if (!href) return "";
  if (href.length > 300) throw new HttpError(400, "Холбоос хэт урт байна");
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (/^https?:\/\//.test(href)) return href;
  throw new HttpError(400, "Холбоос / эсвэл https:// гэж эхэлнэ");
}

export function readHomePromo(body: unknown): HomePromo {
  const input = record(body);
  return {
    heroDates: requireText(input.heroDates, "Баннерын огноог оруулна уу", 40),
    heroTitle: requireText(input.heroTitle, "Баннерын гарчгийг оруулна уу", 80),
    heroOffer: requireText(input.heroOffer, "Баннерын саналыг оруулна уу", 80),
    heroNote: requireText(input.heroNote, "Баннерын тайлбарыг оруулна уу", 400),
    heroImage: readImage(input.heroImage),
    tourKicker: requireText(input.tourKicker, "Шинэ хэрэглэгчийн товч үгийг оруулна уу", 40),
    tourTitle: requireText(input.tourTitle, "Шинэ хэрэглэгчийн гарчгийг оруулна уу", 80),
    tourNote: requireText(input.tourNote, "Шинэ хэрэглэгчийн тайлбарыг оруулна уу", 400),
    tourAction: requireText(input.tourAction, "Шинэ хэрэглэгчийн товчны нэрийг оруулна уу", 40),
    tourHref: readHref(input.tourHref),
    featuredKicker: requireText(input.featuredKicker, "Онцлохын товч үгийг оруулна уу", 40),
    featuredTitle: requireText(input.featuredTitle, "Онцлохын гарчгийг оруулна уу", 80),
    featuredNote: requireText(input.featuredNote, "Онцлохын тайлбарыг оруулна уу", 400),
    featuredAction: requireText(input.featuredAction, "Онцлохын товчны нэрийг оруулна уу", 40),
    featuredHref: readHref(input.featuredHref),
  };
}
