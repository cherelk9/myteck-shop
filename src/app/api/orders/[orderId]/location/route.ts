/* eslint-disable @typescript-eslint/no-explicit-any */
import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{orderId:string}>};
async function allowed(db:any,order:any,userId:string){if(order.user_id===userId)return true;return !!(await db.prepare("SELECT 1 FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager','staff')").bind(order.store_id,userId).first());}
export async function GET(request:Request,ctx:Ctx){const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);const {orderId}=await ctx.params;const db=await getDb();const order=await db.prepare("SELECT id,store_id,user_id,customer_lat,customer_lng,delivery_lat,delivery_lng,delivery_location_updated_at,customer_location_shared_at,delivery_note FROM orders WHERE id=?").bind(orderId).first<any>();if(!order||!await allowed(db,order,user.id))return json({error:"Accès refusé."},403);const events=await db.prepare("SELECT latitude,longitude,accuracy_m,created_at FROM delivery_location_events WHERE order_id=? ORDER BY created_at DESC LIMIT 30").bind(orderId).all();return json({customer:{latitude:order.customer_lat,longitude:order.customer_lng,sharedAt:order.customer_location_shared_at},delivery:{latitude:order.delivery_lat,longitude:order.delivery_lng,updatedAt:order.delivery_location_updated_at,note:order.delivery_note},events:events.results});}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {orderId}=await ctx.params;const body=await request.json() as {latitude?:number;longitude?:number;accuracy?:number;note?:string};
 const lat=Number(body.latitude),lng=Number(body.longitude);if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat < -90||lat>90||lng < -180||lng>180)return json({error:"Coordonnées invalides."},400);
 const db=await getDb();const order=await db.prepare("SELECT id,store_id,user_id FROM orders WHERE id=?").bind(orderId).first<{id:string;store_id:string;user_id:string|null}>();
 if(!order)return json({error:"Commande introuvable."},404);
 const isCustomer=order.user_id===user.id;const isSeller=!!(await db.prepare("SELECT 1 AS ok FROM store_memberships WHERE store_id=? AND user_id=? AND role IN ('owner','admin','manager','staff') AND status='active'").bind(order.store_id,user.id).first());
 if(!isCustomer&&!isSeller)return json({error:"Accès refusé."},403);
 await db.prepare("INSERT INTO delivery_location_events(id,order_id,actor_user_id,latitude,longitude,accuracy_m) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),orderId,user.id,lat,lng,Number.isFinite(body.accuracy)?body.accuracy:null).run();
 if(isCustomer)await db.prepare("UPDATE orders SET customer_lat=?,customer_lng=?,customer_location_shared_at=datetime('now') WHERE id=?").bind(lat,lng,orderId).run();
 else await db.prepare("UPDATE orders SET delivery_lat=?,delivery_lng=?,delivery_location_updated_at=datetime('now'),delivery_note=? WHERE id=?").bind(lat,lng,body.note?.slice(0,250)||null,orderId).run();
 await db.prepare("INSERT INTO notifications(id,store_id,user_id,type,title,body,data_json) VALUES(?,?,?,'location_update','Position actualisée',?,?)").bind(crypto.randomUUID(),order.store_id,isCustomer?null:order.user_id,isCustomer?"Le client a partagé sa position de livraison.":"Le suivi de livraison a été actualisé.",JSON.stringify({orderId,latitude:lat,longitude:lng,actor:isCustomer?"customer":"seller"})).run();
 return json({saved:true,mapUrl:`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`});
}