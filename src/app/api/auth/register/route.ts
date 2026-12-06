import { currentUser, getDb, hashPassword, json, sessionCookie, digest } from "@/lib/shop";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (await currentUser(request)) return json({ error: "Vous êtes déjà connecté." }, 409);
    const body = await request.json() as { email?: string; password?: string; fullName?: string; phone?: string };
    const email = body.email?.trim().toLowerCase();
    const fullName = body.fullName?.trim();
    const password = body.password ?? "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fullName || password.length < 10) {
      return json({ error: "Renseignez un nom, un e-mail valide et un mot de passe de 10 caractères minimum." }, 400);
    }
    const db = await getDb();
    const existing = await db.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (existing) return json({ error: "Cette adresse e-mail est déjà utilisée." }, 409);
    const userId = crypto.randomUUID();
    const credential = await hashPassword(password);
    await db.prepare("INSERT INTO users (id,email,password_hash,full_name,phone) VALUES (?,?,?,?,?)")
      .bind(userId, email, `${credential.salt}:${credential.hash}`, fullName, body.phone?.trim() || null).run();
    const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    await db.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,datetime('now','+30 days'))")
      .bind(crypto.randomUUID(), userId, await digest(token)).run();
    return json({ user: { id: userId, email, full_name: fullName } }, 201, { "Set-Cookie": sessionCookie(token) });
  } catch {
    return json({ error: "Impossible de créer le compte pour le moment." }, 500);
  }
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
