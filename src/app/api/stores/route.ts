import { currentUser, getDb, json } from "@/lib/shop";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connectez-vous pour accéder à vos boutiques." }, 401);
  const db = await getDb();
  const rows = await db.prepare(`SELECT s.id,s.name,s.slug,s.description,s.status,s.currency,sm.role,
    (SELECT COUNT(*) FROM products p WHERE p.store_id=s.id) AS item_count
    FROM store_memberships sm JOIN stores s ON s.id=sm.store_id
    WHERE sm.user_id=? AND sm.status='active' ORDER BY s.created_at DESC`)
    .bind(user.id).all();
  return json({ stores: rows.results });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connectez-vous pour créer une boutique." }, 401);
  const body = await request.json() as { name?: string; description?: string; phone?: string; currency?: string };
  const name = body.name?.trim();
  if (!name || name.length < 2 || name.length > 70) return json({ error: "Le nom doit contenir entre 2 et 70 caractères." }, 400);
  const slug = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return json({ error: "Choisissez un autre nom de boutique." }, 400);
  const db = await getDb();
  const collision = await db.prepare("SELECT id FROM stores WHERE slug=?").bind(slug).first();
  if (collision) return json({ error: "Ce nom de boutique est déjà pris. Essayez un nom différent." }, 409);
  const id = crypto.randomUUID();
  const currency = body.currency === "XAF" ? "XAF" : "XAF";
  try {
    await db.batch([
      db.prepare("INSERT INTO stores (id,owner_user_id,name,slug,description,contact_email,contact_phone,currency,status) VALUES (?,?,?,?,?,?,?,?,'active')")
        .bind(id, user.id, name, slug, body.description?.trim().slice(0,500) || null, user.email, body.phone?.trim().slice(0,40) || user.phone, currency),
      db.prepare("INSERT INTO store_memberships (id,store_id,user_id,role,status) VALUES (?,?,?,'owner','active')")
        .bind(crypto.randomUUID(), id, user.id),
      db.prepare("INSERT INTO store_subscriptions (id,store_id,plan_id,status) VALUES (?,?,'plan-free','active')")
        .bind(crypto.randomUUID(), id)
    ]);
    return json({ store: { id, name, slug, status: "active", currency } }, 201);
  } catch {
    return json({ error: "La boutique n'a pas pu être créée intégralement. Réessayez." }, 500);
  }
}
