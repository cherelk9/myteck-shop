import { currentUser, getDb, json } from "@/lib/shop";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ orderId: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connexion requise." }, 401);

  const { orderId } = await ctx.params;
  const db = await getDb();
  const order = await db
    .prepare(
      "SELECT o.id,o.order_number,o.status,o.created_at,o.confirmed_at,o.store_id,s.name AS store_name,s.slug AS store_slug FROM orders o LEFT JOIN stores s ON s.id=o.store_id WHERE o.id=? AND o.user_id=?",
    )
    .bind(orderId, user.id)
    .first<Record<string, unknown>>();

  if (!order) return json({ error: "Commande introuvable." }, 404);

  const [events, items] = await Promise.all([
    db
      .prepare(
        "SELECT status,note,created_at FROM order_status_events WHERE order_id=? ORDER BY created_at ASC",
      )
      .bind(orderId)
      .all(),
    db
      .prepare(
        `SELECT oi.product_id,oi.product_name,oi.quantity,oi.unit_price_minor,p.store_id,p.currency,p.stock_quantity,p.status AS product_status,s.name AS store_name,
         (SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
         FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id LEFT JOIN stores s ON s.id=p.store_id WHERE oi.order_id=?`,
      )
      .bind(orderId)
      .all(),
  ]);

  const timeline = events.results as {
    status: string;
    note: string | null;
    created_at: string;
  }[];
  const last = timeline[timeline.length - 1];

  if (!last || last.status !== String(order.status)) {
    timeline.push({
      status: String(order.status),
      note: "Dernier état de la commande",
      created_at: String(order.confirmed_at || order.created_at),
    });
  }

  return json({ order, events: timeline, items: items.results });
}
