import { clearSessionCookie, digest, getDb, json } from "@/lib/shop";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const raw = (request.headers.get("cookie") ?? "").match(/(?:^|;\\s*)myteck_session=([^;]+)/)?.[1];
  if (raw) {
    try {
      const token = decodeURIComponent(raw);
      const db = await getDb();
      await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
    } catch {
      // Always clear a malformed or invalid session cookie on logout.
    }
  }
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
}