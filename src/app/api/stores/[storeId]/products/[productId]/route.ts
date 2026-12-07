import { currentUser, getDb, json } from "@/lib/shop";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ storeId: string; productId: string }> };

export async function DELETE(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connexion requise." }, 401);

  const { storeId, productId } = await context.params;
  const db = await getDb();
  const membership = await db.prepare(
    "SELECT role FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager')"
  ).bind(storeId, user.id).first<{ role: string }>();

  if (!membership) return json({ error: "Accès refusé." }, 403);

  const product = await db.prepare(
    "SELECT id,name,status FROM products WHERE id=? AND store_id=?"
  ).bind(productId, storeId).first<{ id: string; name: string; status: string }>();

  if (!product || product.status !== "active") {
    return json({ error: "Produit introuvable ou déjà retiré du catalogue." }, 404);
  }

  // Archive instead of physically deleting: historical order lines and invoices stay intact.
  await db.prepare(
    "UPDATE products SET status='archived',updated_at=datetime('now') WHERE id=? AND store_id=? AND status='active'"
  ).bind(productId, storeId).run();

  return json({ deleted: true, productId, name: product.name });
}

export async function PATCH(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connexion requise." }, 401);

  const { storeId, productId } = await context.params;
  const db = await getDb();
  const membership = await db.prepare(
    "SELECT role FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager')"
  ).bind(storeId, user.id).first<{ role: string }>();

  if (!membership) return json({ error: "Accès refusé." }, 403);

  let body: { brand?: string | null };
  try {
    body = await request.json() as { brand?: string | null };
  } catch {
    return json({ error: "Données invalides." }, 400);
  }

  if (body.brand !== undefined && body.brand !== null && typeof body.brand !== "string") {
    return json({ error: "La marque doit être un texte." }, 400);
  }

  const brand = body.brand?.trim().slice(0, 80) || null;
  const result = await db.prepare(
    "UPDATE products SET brand=?,updated_at=datetime('now') WHERE id=? AND store_id=? AND status!='archived'"
  ).bind(brand, productId, storeId).run();

  if (!(result as { meta?: { changes?: number } }).meta?.changes) {
    return json({ error: "Produit introuvable." }, 404);
  }

  return json({ saved: true, brand });
}
