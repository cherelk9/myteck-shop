import { currentUser, getDb, hashPassword, json, sessionCookie, digest } from "@/lib/shop";

export const dynamic = "force-dynamic";

function logAuth(event: string, details: Record<string, unknown>) {
  console.info("[auth-flow]", JSON.stringify({ event, ...details }));
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  let stage = "session_lookup";
  const mark = (event: string, extra: Record<string, unknown> = {}) =>
    logAuth(event, { requestId, route: "register", stage, elapsedMs: Date.now() - startedAt, ...extra });
  try {
    mark("started");
    if (await currentUser(request)) {
      mark("rejected", { reason: "already_authenticated", status: 409 });
      return json({ error: "Vous êtes déjà connecté.", requestId }, 409, { "x-request-id": requestId });
    }
    stage = "parse_and_validate";
    const body = await request.json() as { email?: string; password?: string; fullName?: string; phone?: string };
    const email = body.email?.trim().toLowerCase();
    const fullName = body.fullName?.trim();
    const password = body.password ?? "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !fullName || password.length < 10) {
      mark("rejected", { reason: "validation", status: 400 });
      return json({ error: "Renseignez un nom, un e-mail valide et un mot de passe de 10 caractères minimum.", requestId }, 400, { "x-request-id": requestId });
    }
    stage = "database_connect";
    const db = await getDb();
    stage = "lookup_existing_user";
    const existing = await db.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (existing) {
      mark("rejected", { reason: "email_already_used", status: 409 });
      return json({ error: "Cette adresse e-mail est déjà utilisée.", requestId }, 409, { "x-request-id": requestId });
    }
    const userId = crypto.randomUUID();
    stage = "password_hash";
    const credential = await hashPassword(password);
    stage = "insert_user";
    await db.prepare("INSERT INTO users (id,email,password_hash,full_name,phone) VALUES (?,?,?,?,?)")
      .bind(userId, email, `${credential.salt}:${credential.hash}`, fullName, body.phone?.trim() || null).run();
    stage = "create_session_token";
    const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    stage = "insert_session";
    await db.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,datetime('now','+30 days'))")
      .bind(crypto.randomUUID(), userId, await digest(token)).run();
    mark("succeeded", { status: 201 });
    return json({ user: { id: userId, email, full_name: fullName }, requestId }, 201, { "Set-Cookie": sessionCookie(token), "x-request-id": requestId });
  } catch (error) {
    mark("failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
      status: 500
    });
    return json({ error: "Impossible de créer le compte pour le moment. Réessayez dans quelques instants.", requestId }, 500, { "x-request-id": requestId });
  }
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).split("+").join("-").split("/").join("_").replace(/=+$/g, "");
}
