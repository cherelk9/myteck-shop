import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic = "force-dynamic";
async function requireAdmin(request: Request) {
 const user=await currentUser(request);
 if(!user)return {response:json({error:"Connexion requise."},401)};
 if(user.role!=="admin"||user.email.toLowerCase()!=="ongouda.lionel.cherel@gmail.com")return {response:json({error:"Accès réservé au compte propriétaire."},403)};
 return {user};
}
export async function GET(request:Request){
 const auth=await requireAdmin(request);if("response" in auth)return auth.response;
 const db=await getDb();
 const rows=await db.prepare(`SELECT p.id,p.store_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.status,p.item_type,s.name AS store_name,(SELECT source_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url FROM products p JOIN stores s ON s.id=p.store_id ORDER BY p.created_at DESC LIMIT 250`).all();
 return json({products:rows.results});
}
export async function POST(request:Request){
 const auth=await requireAdmin(request);if("response" in auth)return auth.response;
 const body=await request.json() as {storeId?:string;name?:string;description?:string;price?:number;stock?:number;imageUrl?:string;categoryId?:string};
 const name=body.name?.trim(),price=Number(body.price),stock=Math.floor(Number(body.stock??0)),imageUrl=body.imageUrl?.trim()||"";
 if(!body.storeId||!name||name.length>140||!Number.isFinite(price)||price<0||price>100000000000||!Number.isInteger(stock)||stock<0)return json({error:"Vérifiez la boutique, le titre, le prix et le stock."},400);
 if(imageUrl){try{const url=new URL(imageUrl);if(!["http:","https:"].includes(url.protocol))throw new Error();}catch{return json({error:"L’image doit être une URL HTTP ou HTTPS valide."},400);}}
 const db=await getDb(),store=await db.prepare("SELECT id FROM stores WHERE id=? AND status='active'").bind(body.storeId).first();
 if(!store)return json({error:"Boutique introuvable ou inactive."},404);
 const plan=await db.prepare("SELECT sp.product_limit FROM store_subscriptions ss JOIN subscription_plans sp ON sp.id=ss.plan_id WHERE ss.store_id=? AND ss.status IN ('active','trialing') ORDER BY ss.created_at DESC LIMIT 1").bind(body.storeId).first<{product_limit:number}>();
 if(!plan)return json({error:"Aucun forfait actif pour cette boutique."},403);
 const count=await db.prepare("SELECT COUNT(*) AS total FROM products WHERE store_id=? AND item_type='product'").bind(body.storeId).first<{total:number}>();
 if((count?.total??0)>=plan.product_limit)return json({error:`La limite gratuite de ${plan.product_limit} produits est atteinte.`},403);
 if(body.categoryId){const cat=await db.prepare("SELECT id FROM categories WHERE id=? AND (store_id IS NULL OR store_id=?) AND is_active=1").bind(body.categoryId,body.storeId).first();if(!cat)return json({error:"Catégorie invalide."},400);}
 const id=crypto.randomUUID(),slugBase=name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"article",slug=slugBase+"-"+id.slice(0,8);
 const statements=[db.prepare("INSERT INTO products (id,store_id,category_id,name,slug,description,price_minor,currency,stock_quantity,status,item_type) VALUES (?,?,?,?,?,?,?,?,?,'active','product')").bind(id,body.storeId,body.categoryId||null,name,slug,body.description?.trim().slice(0,2000)||null,Math.round(price*100),"XAF",stock)];
 if(imageUrl)statements.push(db.prepare("INSERT INTO product_images (id,product_id,object_key,source_url,alt_text,sort_order) VALUES (?,?,?,?,?,0)").bind(crypto.randomUUID(),id,"external:"+id,imageUrl,name));
 await db.batch(statements);
 return json({product:{id,store_id:body.storeId,name,description:body.description||"",price_minor:Math.round(price*100),currency:"XAF",stock_quantity:stock,status:"active",image_url:imageUrl}},201);
}