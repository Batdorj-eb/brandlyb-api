export type FieldError = { path: string; message: string };

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details: FieldError[] = [],
  ) {
    super(message);
  }
}

export function notFound(message = "Мэдээлэл олдсонгүй") {
  return new HttpError(404, message);
}
