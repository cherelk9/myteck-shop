import {getDb,json} from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{productId:string}>};
export async function GET(_request:Request,ctx:Ctx){
 const {productId}=await ctx.params;const db=await getDb();
 const product=await db.prepare(`SELECT p.id,p.store_id,p.name,p.slug,p.description,p.price_minor,p.compare_at_price_minor,p.currency,p.stock_quantity,p.status,p.item_type,s.name AS store_name,s.slug AS store_slug,c.name AS category_name,(SELECT logo_key FROM stores WHERE id=s.id) AS logo_key FROM products p JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.status='active' AND s.status='active'`).bind(productId).first<Record<string,unknown>>();
 if(!product)return json({error:"Produit introuvable."},404);
 const [images,variants]=await Promise.all([
  db.prepare("SELECT id,source_url,alt_text,sort_order FROM product_images WHERE product_id=? ORDER BY sort_order,created_at").bind(productId).all(),
  db.prepare("SELECT id,name,options_json,price_minor,stock_quantity FROM product_variants WHERE product_id=? AND is_active=1 ORDER BY created_at").bind(productId).all()
 ]);
 return json({product,images:images.results.map((item)=>{const x=item as {id:string;source_url:string|null;alt_text:string|null;sort_order:number};return {...x,url:x.source_url||"/api/images/"+x.id}}),variants:variants.results});
}