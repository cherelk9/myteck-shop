import { currentUser, getDb, json } from "@/lib/shop";
import { sendNewProductPush } from "@/lib/web-push";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ storeId: string }> };

async function canManage(storeId: string, userId: string) {
  const db = await getDb();
  return db.prepare("SELECT role FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager')")
    .bind(storeId, userId).first<{ role: string }>();
}

export async function GET(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connexion requise." }, 401);
  const { storeId } = await context.params;
  if (!await canManage(storeId, user.id)) return json({ error: "Accès refusé." }, 403);
  const db = await getDb();
  const result = await db.prepare("SELECT id,name,description,sku,brand,price_minor,currency,stock_quantity,status,item_type,created_at FROM products WHERE store_id=? AND status='active' ORDER BY created_at DESC")
    .bind(storeId).all();
  return json({ products: result.results });
}

export async function POST(request: Request, context: Context) {
  const user = await currentUser(request);
  if (!user) return json({ error: "Connexion requise." }, 401);
  const { storeId } = await context.params;
  if (!await canManage(storeId, user.id)) return json({ error: "Accès refusé." }, 403);
  const body = await request.json() as { name?: string; description?: string; price?: number; stock?: number; type?: string; sku?: string; categoryId?: string; category_id?: string };
  const name = body.name?.trim();
  const type = body.type === "service" ? "service" : "product";
  const price = Number(body.price);
  const stock = type === "service" ? 0 : Math.floor(Number(body.stock ?? 0));
  if (!name || name.length > 140 || !Number.isFinite(price) || price < 0 || price > 100000000000 || !Number.isInteger(stock) || stock < 0) {
    return json({ error: "Vérifiez le nom, le prix et le stock." }, 400);
  }
  const db = await getDb();
  const plan = await db.prepare(`SELECT sp.product_limit,sp.service_limit FROM store_subscriptions ss
    JOIN subscription_plans sp ON sp.id=ss.plan_id WHERE ss.store_id=? AND ss.status IN ('active','trialing')
    ORDER BY ss.created_at DESC LIMIT 1`).bind(storeId).first<{ product_limit: number; service_limit: number }>();
  if (!plan) return json({ error: "Aucun abonnement actif pour cette boutique." }, 403);
  const count = await db.prepare("SELECT COUNT(*) AS total FROM products WHERE store_id=? AND item_type=?")
    .bind(storeId, type).first<{ total: number }>();
  const limit = type === "service" ? plan.service_limit : plan.product_limit;
  if ((count?.total ?? 0) >= limit) return json({ error: `Limite de ${limit} ${type === "service" ? "services" : "produits"} atteinte pour la formule actuelle.` }, 403);
  const slugBase = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const categoryId = body.categoryId || body.category_id || null;
  if (categoryId) {
    const category = await db.prepare("SELECT id FROM categories WHERE id=? AND (store_id IS NULL OR store_id=?) AND is_active=1").bind(categoryId, storeId).first();
    if (!category) return json({ error: "Catégorie invalide." }, 400);
  }
  const id = crypto.randomUUID();
  const slug = `${slugBase || "article"}-${id.slice(0, 8)}`;
  try {
    await db.prepare(`INSERT INTO products (id,store_id,category_id,name,slug,description,sku,price_minor,currency,stock_quantity,status,item_type)
      VALUES (?,?,?,?,?,?,?,?,?,?, 'active',?)`)
      .bind(id, storeId, categoryId, name, slug, body.description?.trim() || null, body.sku?.trim() || null, Math.round(price * 100), "XAF", stock, type).run();
    if (type === "product" && stock < 3) {
      const owner = await db.prepare("SELECT user_id FROM store_memberships WHERE store_id=? AND role='owner' AND status='active' ORDER BY created_at LIMIT 1")
        .bind(storeId).first<{ user_id: string }>();
      const title = stock === 0 ? "Produit créé sans stock" : "Stock initial faible";
      const message = stock === 0
        ? `Le produit « ${name} » a été enregistré avec un stock nul et n'apparaîtra pas dans le catalogue public.`
        : `Le produit « ${name} » commence avec seulement ${stock} unité(s) en stock. Pensez à prévoir un réapprovisionnement.`;
      await db.prepare("INSERT INTO notifications(id,store_id,user_id,type,title,body,data_json) VALUES(?,?,?,?,?,?,?)")
        .bind(crypto.randomUUID(), storeId, owner?.user_id || null, stock === 0 ? "stock_out" : "stock_low", title, message, JSON.stringify({ productId: id, productName: name, remaining: stock })).run();
    }
    if (type === "product") {
      try {
        const store = await db.prepare("SELECT name FROM stores WHERE id=?").bind(storeId).first<{name:string}>();
        const image = await db.prepare("SELECT id FROM product_images WHERE product_id=? ORDER BY sort_order ASC,created_at ASC LIMIT 1").bind(id).first<{id:string}>();
        await sendNewProductPush({productId:id,name,priceMinor:Math.round(price*100),currency:"XAF",storeName:store?.name||"Une boutique Myteck Shop",imageUrl:image?"/api/images/"+encodeURIComponent(image.id):"/myteck-logo.jpg"});
      } catch { /* Push delivery must never make a successful product creation fail. */ }
    }
    return json({ product: { id, name, description: body.description || null, price_minor: Math.round(price * 100), currency: "XAF", stock_quantity: stock, status: "active", item_type: type } }, 201);
  } catch {
    return json({ error: "Impossible d'enregistrer cet article. Vérifiez notamment que le SKU n'est pas déjà utilisé." }, 409);
  }
}
