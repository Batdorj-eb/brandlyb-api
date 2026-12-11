import "dotenv/config";

function numberFrom(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function required(name: string, fallback: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`${name} is required`);
  return value;
}

export const config = {
  port: numberFrom("PORT", 4001),
  databaseUrl: required("DATABASE_URL", "postgres://brandlyb:brandlyb@localhost:5434/brandlyb"),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? "http://localhost:3000",
  jwtSecret: required("JWT_SECRET", "brand-lyb-dev-secret"),
};
