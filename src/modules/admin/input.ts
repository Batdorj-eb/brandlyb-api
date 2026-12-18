import { HttpError } from "../../http/errors";
import type { FeatureKind } from "../../lib/featured";
import { readImage } from "../../lib/image";
import { calendarDate } from "../../lib/week";

function record(body: unknown): Record<string, unknown> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "Оруулсан мэдээлэл буруу байна");
  }
  return body as Record<string, unknown>;
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function requireText(value: unknown, message: string, max: number) {
  const next = text(value);
  if (!next || next.length > max) throw new HttpError(400, message);
  return next;
}

function optionalText(value: unknown, max: number) {
  const next = text(value);
  if (next.length > max) throw new HttpError(400, "Текст хэт урт байна");
  return next;
}

function readEmail(value: unknown) {
  const email = text(value).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new HttpError(400, "И-мэйл хаягаа зөв оруулна уу");
  }
  return email;
}

function readPhone(value: unknown) {
  const phone = text(value).replace(/[\s-]/g, "");
  if (!/^\d{8,}$/.test(phone)) throw new HttpError(400, "Утасны дугаар хамгийн багадаа 8 оронтой байна");
  return phone;
}

function readCalendarDate(value: unknown) {
  const raw = text(value);
  const date = calendarDate(raw);
  if (!date) throw new HttpError(400, "Календараас өдөр сонгоно уу");
  return date;
}

function readFeaturedRange(fromValue: unknown, untilValue: unknown, required: boolean) {
  const fromEmpty = text(fromValue) === "";
  const untilEmpty = text(untilValue) === "";
  if (fromEmpty && untilEmpty) {
    if (required) throw new HttpError(400, "Эхлэх болон дуусах өдрийг сонгоно уу");
    return { featuredFrom: null, featuredUntil: null };
  }
  if (fromEmpty || untilEmpty) throw new HttpError(400, "Эхлэх болон дуусах өдрийг хоёуланг нь сонгоно уу");
  const featuredFrom = readCalendarDate(fromValue);
  const featuredUntil = readCalendarDate(untilValue);
  if (featuredUntil < featuredFrom) throw new HttpError(400, "Дуусах өдөр эхлэх өдрөөс өмнө байж болохгүй");
  return { featuredFrom, featuredUntil };
}

export function readStoreEdit(body: unknown) {
  const input = record(body);
  return {
    name: requireText(input.name, "Дэлгүүрийн нэрийг оруулна уу", 80),
    ownerName: requireText(input.ownerName, "Эзэмшигчийн нэрийг оруулна уу", 80),
    phone: readPhone(input.phone),
    email: readEmail(input.email),
    about: optionalText(input.about, 500),
    image: readImage(input.image),
  };
}

function readAccess(value: unknown): "full" | "readonly" {
  if (value === "full" || value === "readonly") return value;
  throw new HttpError(400, "Зэрэглэл буруу байна");
}

export function readAdminCreate(body: unknown) {
  const input = record(body);
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 6 || password.length > 72) throw new HttpError(400, "Нууц үг хамгийн багадаа 6 тэмдэгт");
  return {
    name: requireText(input.name, "Нэр оруулна уу", 80),
    email: readEmail(input.email),
    password,
    access: readAccess(input.access),
  };
}

function readParentId(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  return requireText(value, "Эцэг ангилал буруу байна", 80);
}

export function readCategoryWrite(body: unknown) {
  const input = record(body);
  return {
    name: requireText(input.name, "Ангиллын нэрийг оруулна уу", 80),
    parentId: readParentId(input.parentId),
  };
}

export function readUserEdit(body: unknown) {
  const input = record(body);
  return {
    name: requireText(input.name, "Нэр оруулна уу", 80),
    email: readEmail(input.email),
    access: input.access === undefined ? undefined : readAccess(input.access),
  };
}

export function readProductEdit(body: unknown) {
  const input = record(body);
  if (typeof input.verified !== "boolean") throw new HttpError(400, "Оруулсан мэдээлэл буруу байна");
  return {
    name: requireText(input.name, "Барааны нэрийг оруулна уу", 120),
    price: requireText(input.price, "Үнэ оруулна уу", 40),
    category: requireText(input.category, "Ангилал сонгоно уу", 80),
    description: optionalText(input.description, 2000),
    brandSlug: requireText(input.brandSlug, "Брэнд сонгоно уу", 80),
    verified: input.verified,
    image: readImage(input.image),
  };
}

export function readBrandEdit(body: unknown) {
  const input = record(body);
  return {
    name: requireText(input.name, "Брэндийн нэрийг оруулна уу", 80),
    ...readFeaturedRange(input.featuredFrom, input.featuredUntil, false),
    image: readImage(input.image),
  };
}

export function readFeaturedKind(value: unknown): FeatureKind {
  if (value === "product" || value === "brand" || value === "store") return value;
  throw new HttpError(400, "Төрөл сонгоно уу");
}

export function readFeaturedWrite(body: unknown) {
  const input = record(body);
  const range = readFeaturedRange(input.featuredFrom, input.featuredUntil, true);
  return {
    kind: readFeaturedKind(input.kind),
    targetId: requireText(input.targetId, "Жагсаалтаас сонгоно уу", 80),
    featuredFrom: range.featuredFrom as string,
    featuredUntil: range.featuredUntil as string,
  };
}

export function readLogEdit(body: unknown) {
  const input = record(body);
  return { detail: requireText(input.detail, "Лог хоосон байж болохгүй", 1000) };
}
