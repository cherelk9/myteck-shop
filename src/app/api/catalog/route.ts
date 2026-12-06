import { getDb, json } from "@/lib/shop";
export const runtime = "edge";
export const dynamic = "force-dynamic";
export async function GET() {
 const db=await getDb();
 const result=await db.prepare(`SELECT p.id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.item_type,s.name AS store_name,s.slug AS store_slug FROM products p JOIN stores s ON s.id=p.store_id WHERE p.status='active' AND s.status='active' ORDER BY p.created_at DESC LIMIT 100`).all();
 return json({products:result.results});
}