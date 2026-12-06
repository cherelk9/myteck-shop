import { currentUser, getDb, json } from "@/lib/shop";

export const dynamic = "force-dynamic";

type AdminAuth =
  | { user: NonNullable<Awaited<ReturnType<typeof currentUser>>>; response?: never }
  | { user?: never; response: Response };

async function requireAdmin(request: Request): Promise<AdminAuth> {
  const user = await currentUser(request);
  if (!user) return { response: json({ error: "Connexion requise." }, 401) };
  if (user.role !== "admin" || user.email.toLowerCase() !== "ongouda.lionel.cherel@gmail.com") return { response: json({ error: "Accès réservé au compte propriétaire." }, 403) };
  return { user };
}

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;
  const db = await getDb();
  const [users, stores, products, orders, recentUsers, recentStores] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS total FROM users").first<{ total: number }>(),
    db.prepare("SELECT COUNT(*) AS total FROM stores").first<{ total: number }>(),
    db.prepare("SELECT COUNT(*) AS total FROM products").first<{ total: number }>(),
    db.prepare("SELECT COUNT(*) AS total FROM orders").first<{ total: number }>(),
    db.prepare("SELECT id,email,full_name,role,is_active,created_at FROM users ORDER BY created_at DESC LIMIT 100").all(),
    db.prepare("SELECT s.id,s.name,s.slug,s.status,s.currency,s.created_at,u.email AS owner_email,(SELECT COUNT(*) FROM products p WHERE p.store_id=s.id) AS product_count,(SELECT COUNT(*) FROM orders o WHERE o.store_id=s.id) AS order_count FROM stores s LEFT JOIN users u ON u.id=s.owner_user_id ORDER BY s.created_at DESC LIMIT 100").all()
  ]);
  return json({
    owner: { email: auth.user.email, role: auth.user.role },
    metrics: { users: users?.total ?? 0, stores: stores?.total ?? 0, products: products?.total ?? 0, orders: orders?.total ?? 0 },
    users: recentUsers.results,
    stores: recentStores.results
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.response) return auth.response;
  const body = await request.json() as { userId?: string; role?: string; isActive?: boolean };
  if (!body.userId || (body.role === undefined && body.isActive === undefined)) {
    return json({ error: "Indiquez le compte et la modification à effectuer." }, 400);
  }
  if (body.userId === auth.user.id && (body.role && body.role !== "admin" || body.isActive === false)) {
    return json({ error: "Vous ne pouvez pas retirer vos propres droits propriétaire ni désactiver votre compte." }, 400);
  }
  if (body.role !== undefined && !["admin", "customer"].includes(body.role)) {
    return json({ error: "Rôle global invalide. Les rôles vendeurs se gèrent au niveau de chaque boutique." }, 400);
  }
  const db = await getDb();
  const target = await db.prepare("SELECT id FROM users WHERE id=?").bind(body.userId).first();
  if (!target) return json({ error: "Compte introuvable." }, 404);
  if (body.role !== undefined) await db.prepare("UPDATE users SET role=?,updated_at=datetime('now') WHERE id=?").bind(body.role, body.userId).run();
  if (body.isActive !== undefined) await db.prepare("UPDATE users SET is_active=?,updated_at=datetime('now') WHERE id=?").bind(body.isActive ? 1 : 0, body.userId).run();
  return json({ updated: true, userId: body.userId });
}
