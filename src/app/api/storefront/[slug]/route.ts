import { getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{slug:string}>};
export async function GET(_request:Request,ctx:Ctx){
 const {slug}=await ctx.params;const db=await getDb();
 const store=await db.prepare(`SELECT s.id,s.name,s.slug,s.description,s.currency,s.logo_key,b.display_name,b.logo_url,b.primary_color,b.accent_color,b.address,b.city,b.country,b.phone,b.email
 FROM stores s LEFT JOIN store_branding b ON b.store_id=s.id WHERE s.slug=? AND s.status='active'`).bind(slug).first<Record<string,unknown>>();
 if(!store)return json({error:"Boutique introuvable."},404);
 const products=await db.prepare(`SELECT p.id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.brand,c.name AS category_name,
 (SELECT CASE WHEN pi.source_url IS NOT NULL THEN pi.source_url ELSE '/api/images/'||pi.id END FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
 FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.store_id=? AND p.status='active' AND (p.item_type='service' OR p.stock_quantity>0) ORDER BY p.created_at DESC LIMIT 100`).bind(store.id).all();
 return json({store:{...store,logo_url:store.logo_url|| (store.logo_key?'/api/store-logo/'+store.id:null)},products:products.results});
}
