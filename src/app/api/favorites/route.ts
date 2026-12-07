import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const db=await getDb();
 const rows=await db.prepare(`SELECT p.id,p.store_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.item_type,s.name AS store_name,s.slug AS store_slug,c.name AS category_name,
 (SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
 FROM customer_favorites f JOIN products p ON p.id=f.product_id JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id
 WHERE f.user_id=? AND p.status='active' AND s.status='active' ORDER BY f.created_at DESC`).bind(user.id).all();
 return json({products:rows.results});
}
export async function POST(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connectez-vous pour enregistrer vos favoris."},401);
 const body=await request.json() as {productId?:string};if(!body.productId)return json({error:"Produit manquant."},400);
 const db=await getDb();const product=await db.prepare("SELECT id FROM products WHERE id=? AND status='active'").bind(body.productId).first();
 if(!product)return json({error:"Produit indisponible."},404);
 await db.prepare("INSERT OR IGNORE INTO customer_favorites(user_id,product_id) VALUES(?,?)").bind(user.id,body.productId).run();
 return json({saved:true});
}
export async function DELETE(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const body=await request.json() as {productId?:string};if(!body.productId)return json({error:"Produit manquant."},400);
 const db=await getDb();await db.prepare("DELETE FROM customer_favorites WHERE user_id=? AND product_id=?").bind(user.id,body.productId).run();return json({removed:true});
}
