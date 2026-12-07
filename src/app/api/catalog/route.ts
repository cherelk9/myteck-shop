import { getDb, json } from "@/lib/shop";
export const dynamic = "force-dynamic";
export async function GET() {
 const db=await getDb();
 const result=await db.prepare(`SELECT p.id,p.store_id,p.category_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.item_type,c.name AS category_name,s.name AS store_name,s.slug AS store_slug,CASE WHEN s.logo_key IS NOT NULL THEN '/api/store-logo/'||s.id ELSE NULL END AS store_logo_url,(SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.created_at LIMIT 1) AS image_url FROM products p JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id WHERE p.status='active' AND s.status='active' AND (p.item_type='service' OR p.stock_quantity>0) ORDER BY p.created_at DESC LIMIT 100`).all();
 return json({products:result.results});
}