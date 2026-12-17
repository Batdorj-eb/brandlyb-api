import { HttpError } from "../../http/errors";
import { readImage } from "../../lib/image";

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

function readBank(value: unknown) {
  return requireText(value, "Банкны нэрийг оруулна уу", 40);
}

function readAccount(value: unknown) {
  const account = text(value).replace(/[\s-]/g, "");
  if (!/^\d{6,22}$/.test(account)) throw new HttpError(400, "Дансны дугаар 6–22 оронтой тоо байна");
  return account;
}

export type RegisterInput = {
  storeName: string;
  ownerName: string;
  phone: string;
  email: string;
  password: string;
  about: string;
  bankName: string;
  accountNumber: string;
};

export function readRegister(body: unknown): RegisterInput {
  const input = record(body);
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 6 || password.length > 72) throw new HttpError(400, "Нууц үг хамгийн багадаа 6 тэмдэгт");
  return {
    storeName: requireText(input.storeName, "Дэлгүүрийн нэрийг оруулна уу", 80),
    ownerName: requireText(input.ownerName, "Эзэмшигчийн нэрийг оруулна уу", 80),
    phone: readPhone(input.phone),
    email: readEmail(input.email),
    password,
    about: optionalText(input.about, 500),
    bankName: readBank(input.bankName),
    accountNumber: readAccount(input.accountNumber),
  };
}

export function readLogin(body: unknown) {
  const input = record(body);
  const password = typeof input.password === "string" ? input.password : "";
  if (!password) throw new HttpError(400, "Нууц үг оруулна уу");
  return { email: readEmail(input.email), password };
}

export function readStoreUpdate(body: unknown) {
  const input = record(body);
  return {
    name: requireText(input.name, "Дэлгүүрийн нэрийг оруулна уу", 80),
    ownerName: requireText(input.ownerName, "Эзэмшигчийн нэрийг оруулна уу", 80),
    phone: readPhone(input.phone),
    about: optionalText(input.about, 500),
    image: readImage(input.image),
    bankName: readBank(input.bankName),
    accountNumber: readAccount(input.accountNumber),
  };
}

export function readProduct(body: unknown) {
  const input = record(body);
  const brandSlug = text(input.brandSlug);
  const newBrandName = optionalText(input.newBrandName, 80);
  if (!brandSlug && !newBrandName) throw new HttpError(400, "Брэнд сонгоно уу");
  if (input.featureThisWeek !== undefined && typeof input.featureThisWeek !== "boolean") {
    throw new HttpError(400, "Оруулсан мэдээлэл буруу байна");
  }
  return {
    name: requireText(input.name, "Барааны нэрийг оруулна уу", 120),
    price: requireText(input.price, "Үнэ оруулна уу", 40),
    category: requireText(input.category, "Ангилал сонгоно уу", 80),
    description: optionalText(input.description, 2000),
    brandSlug,
    newBrandName,
    featureThisWeek: input.featureThisWeek === true,
    image: readImage(input.image),
    newBrandImage: readImage(input.newBrandImage),
  };
}
