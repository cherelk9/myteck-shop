import { clearSessionCookie, currentUser, digest, getDb, json } from "@/lib/shop";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const cookie = request.headers.get("cookie") ?? "";
  const token = cookie.match(/(?:^|;\s*)myteck_session=([^;]+)/)?.[1];
  if (token) {
    const db = await getDb();
    await db.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(decodeURIComponent(token))).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
}
