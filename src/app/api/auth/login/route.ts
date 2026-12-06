import { digest, getDb, hashPassword, json, sessionCookie } from "@/lib/shop";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json() as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase();
    const password = body.password ?? "";
    if (!email || !password) return json({ error: "E-mail et mot de passe requis." }, 400);
    const db = await getDb();
    const user = await db.prepare("SELECT id,email,password_hash,full_name,is_active FROM users WHERE email=?").bind(email)
      .first<{ id: string; email: string; password_hash: string; full_name: string; is_active: number }>();
    if (!user || !user.is_active) return json({ error: "Identifiants incorrects." }, 401);
    const [salt, stored] = user.password_hash.split(":");
    const candidate = await hashPassword(password, salt);
    if (!stored || candidate.hash !== stored) return json({ error: "Identifiants incorrects." }, 401);
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    let binary = "";
    tokenBytes.forEach((b) => { binary += String.fromCharCode(b); });
    const token = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
    await db.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,datetime('now','+30 days'))")
      .bind(crypto.randomUUID(), user.id, await digest(token)).run();
    return json({ user: { id: user.id, email: user.email, full_name: user.full_name } }, 200, { "Set-Cookie": sessionCookie(token) });
  } catch {
    return json({ error: "Connexion indisponible. Réessayez." }, 500);
  }
}
