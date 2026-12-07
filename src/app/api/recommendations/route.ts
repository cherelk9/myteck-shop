import { getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const url=new URL(request.url),productId=url.searchParams.get("productId"),db=await getDb();
 if(productId){
  const product=await db.prepare("SELECT store_id,category_id,brand FROM products WHERE id=? AND status='active'").bind(productId).first<{store_id:string;category_id:string|null;brand:string|null}>();
  if(!product)return json({products:[]});
  const rows=await db.prepare(`SELECT p.id,p.store_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.brand,c.name AS category_name,s.name AS store_name,s.slug AS store_slug,
  (SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
  FROM products p JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id
  WHERE p.id<>? AND p.status='active' AND s.status='active' AND (p.item_type='service' OR p.stock_quantity>0)
  AND ((? IS NOT NULL AND p.category_id=?) OR (? IS NOT NULL AND lower(p.brand)=lower(?)) OR (? IS NULL AND ? IS NULL AND p.store_id=?))
  ORDER BY CASE WHEN p.category_id=? THEN 0 ELSE 1 END,p.created_at DESC LIMIT 8`).bind(productId,product.category_id,product.category_id,product.brand,product.brand,product.category_id,product.brand,product.store_id).all();
  return json({products:rows.results});
 }
 const rows=await db.prepare(`SELECT p.id,p.store_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.brand,c.name AS category_name,s.name AS store_name,s.slug AS store_slug,
 (SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url,
 (SELECT COUNT(*) FROM product_reviews r WHERE r.product_id=p.id) AS review_count,
 (SELECT AVG(rating) FROM product_reviews r WHERE r.product_id=p.id) AS rating
 FROM products p JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id
 WHERE p.status='active' AND s.status='active' AND (p.item_type='service' OR p.stock_quantity>0)
 ORDER BY review_count DESC,rating DESC,p.is_featured DESC,p.created_at DESC LIMIT 8`).all();
 return json({products:rows.results});
}
