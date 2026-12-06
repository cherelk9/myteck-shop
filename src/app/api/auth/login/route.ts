import { digest, getDb, hashPassword, json, sessionCookie } from "@/lib/shop";

export const dynamic = "force-dynamic";

function logAuth(event: string, details: Record<string, unknown>) {
  console.info("[auth-flow]", JSON.stringify({ event, ...details }));
}

export async function POST(request: Request) {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  let stage = "parse_and_validate";
  const mark = (event: string, extra: Record<string, unknown> = {}) =>
    logAuth(event, { requestId, route: "login", stage, elapsedMs: Date.now() - startedAt, ...extra });
  try {
    mark("started");
    const body = await request.json() as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase();
    const password = body.password ?? "";
    if (!email || !password) {
      mark("rejected", { reason: "missing_credentials", status: 400 });
      return json({ error: "E-mail et mot de passe requis.", requestId }, 400, { "x-request-id": requestId });
    }
    stage = "database_connect";
    const db = await getDb();
    stage = "lookup_user";
    const user = await db.prepare("SELECT id,email,password_hash,full_name,is_active FROM users WHERE email=?").bind(email)
      .first<{ id: string; email: string; password_hash: string; full_name: string; is_active: number }>();
    if (!user || !user.is_active) {
      mark("rejected", { reason: "user_not_found_or_inactive", status: 401 });
      return json({ error: "Identifiants incorrects.", requestId }, 401, { "x-request-id": requestId });
    }
    stage = "verify_password";
    const [salt, stored] = user.password_hash.split(":");
    const candidate = await hashPassword(password, salt);
    if (!stored || candidate.hash !== stored) {
      mark("rejected", { reason: "password_mismatch", status: 401 });
      return json({ error: "Identifiants incorrects.", requestId }, 401, { "x-request-id": requestId });
    }
    stage = "create_session_token";
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    let binary = "";
    tokenBytes.forEach((b) => { binary += String.fromCharCode(b); });
    const token = btoa(binary).split("+").join("-").split("/").join("_").replace(/=+$/g, "");
    stage = "insert_session";
    await db.prepare("INSERT INTO sessions (id,user_id,token_hash,expires_at) VALUES (?,?,?,datetime('now','+30 days'))")
      .bind(crypto.randomUUID(), user.id, await digest(token)).run();
    mark("succeeded", { status: 200 });
    return json({ user: { id: user.id, email: user.email, full_name: user.full_name }, requestId }, 200, { "Set-Cookie": sessionCookie(token), "x-request-id": requestId });
  } catch (error) {
    mark("failed", {
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorMessage: error instanceof Error ? error.message : String(error),
      status: 500
    });
    return json({ error: "Connexion indisponible. Réessayez.", requestId }, 500, { "x-request-id": requestId });
  }
}
