import { getCloudflareContext } from "@opennextjs/cloudflare";

type Statement = {
  bind(...values: unknown[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
};
type Database = { prepare(sql: string): Statement; batch<T = unknown>(statements: Statement[]): Promise<T[]> };

export async function getDb() {
  const { env } = getCloudflareContext();
  return (env as unknown as { DB: Database }).DB;
}

const encoder = new TextEncoder();
const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (value: string) => new Uint8Array(value.match(/.{1,2}/g)?.map((x) => parseInt(x, 16)) ?? []);

const PASSWORD_HASH_ITERATIONS = 100000;

export async function hashPassword(password: string, saltHex?: string) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PASSWORD_HASH_ITERATIONS }, key, 256);
  return { salt: toHex(salt), hash: toHex(new Uint8Array(bits)) };
}

export async function digest(value: string) {
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}

function readSessionToken(request: Request) {
  const raw = (request.headers.get("cookie") ?? "").match(/(?:^|;\\s*)myteck_session=([^;]+)/)?.[1];
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export async function currentUser(request: Request) {
  const token = readSessionToken(request);
  if (!token) return null;
  const db = await getDb();
  return db.prepare(`SELECT u.id,u.email,u.full_name,u.phone,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > datetime('now') AND u.is_active=1`)
    .bind(await digest(token)).first<{ id: string; email: string; full_name: string; phone: string | null; role: string }>();
}

export function sessionCookie(token: string) {
  return `myteck_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
}

export function clearSessionCookie() {
  return "myteck_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
}

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(data, { status, headers });
}