export function formatPrice(raw: string) {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  return `${Number(digits).toLocaleString("en-US")}₮`;
}
