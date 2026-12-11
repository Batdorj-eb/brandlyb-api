import { HttpError } from "../http/errors";

export function readImage(value: unknown) {
  if (value == null || value === "") return null;
  if (typeof value !== "string") throw new HttpError(400, "Зургийн хаяг буруу байна");
  const image = value.trim();
  if (!/^\/uploads\/(?:seed|files)\/[a-zA-Z0-9._-]+$/.test(image)) {
    throw new HttpError(400, "Зургийн хаяг буруу байна");
  }
  return image;
}
