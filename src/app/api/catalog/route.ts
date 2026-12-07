import { getDb, json } from "@/lib/shop";
export const dynamic = "force-dynamic";
export async function GET(request:Request) {
 const db=await getDb(),url=new URL(request.url);
 const q=(url.searchParams.get("q")||"").trim().slice(0,100);
 const category=url.searchParams.get("category")||"",brand=url.searchParams.get("brand")||"";
 const min=Number(url.searchParams.get("min")||0),max=Number(url.searchParams.get("max")||0),available=url.searchParams.get("available")!=="0";
 const rows=await db.prepare(`SELECT p.id,p.store_id,p.category_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.item_type,p.brand,c.name AS category_name,s.name AS store_name,s.slug AS store_slug,CASE WHEN s.logo_key IS NOT NULL THEN '/api/store-logo/'||s.id ELSE NULL END AS store_logo_url,
 (SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.created_at LIMIT 1) AS image_url
 FROM products p JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id
 WHERE p.status='active' AND s.status='active' AND (?=0 OR p.item_type='service' OR p.stock_quantity>0)
 AND (?='' OR p.category_id=?) AND (?='' OR lower(COALESCE(p.brand,''))=lower(?))
 AND (?<=0 OR p.price_minor>=?) AND (?<=0 OR p.price_minor<=?) AND (?=0 OR p.item_type='service' OR p.stock_quantity>0)
 AND (?='' OR lower(p.name) LIKE '%'||lower(?)||'%' OR lower(COALESCE(p.description,'')) LIKE '%'||lower(?)||'%' OR lower(s.name) LIKE '%'||lower(?)||'%' OR lower(COALESCE(p.brand,'')) LIKE '%'||lower(?)||'%' OR lower(COALESCE(c.name,'')) LIKE '%'||lower(?)||'%')
 ORDER BY p.is_featured DESC,p.created_at DESC LIMIT 100`).bind(available?1:0,category,category,brand,brand,Number.isFinite(min)?min:0,Number.isFinite(min)?min:0,Number.isFinite(max)?max:0,Number.isFinite(max)?max:0,available?1:0,q,q,q,q,q,q).all();
 return json({products:rows.results});
}