import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{storeId:string}>};
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {storeId}=await ctx.params;const db=await getDb();
 const member=await db.prepare("SELECT 1 FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager','staff')").bind(storeId,user.id).first();
 if(!member)return json({error:"Accès refusé."},403);
 const rows=await db.prepare("SELECT id,order_number,customer_name,customer_phone,total_minor,currency,status,payment_status,created_at,confirmed_at,invoice_id,customer_lat,customer_lng,customer_location_shared_at,(SELECT accuracy_m FROM delivery_location_events e WHERE e.order_id=orders.id AND e.actor_user_id=orders.user_id ORDER BY e.created_at DESC LIMIT 1) AS customer_location_accuracy_m,delivery_lat,delivery_lng FROM orders WHERE store_id=? ORDER BY created_at DESC LIMIT 100").bind(storeId).all();
 return json({orders:rows.results});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connectez-vous pour commander."},401);
 const {storeId}=await ctx.params;const db=await getDb();
 const store=await db.prepare("SELECT id,name,currency,status FROM stores WHERE id=? AND status='active'").bind(storeId).first<{id:string;name:string;currency:string;status:string}>();
 if(!store)return json({error:"Boutique indisponible."},404);
 const body=await request.json() as {items?:{productId:string;quantity:number}[];customerName?:string;phone?:string;email?:string;address?:string;city?:string;notes?:string;latitude?:number;longitude?:number;accuracy?:number};
 const items=body.items;
 if(!Array.isArray(items)||!items.length||items.length>30)return json({error:"Ajoutez au moins un article."},400);
 if(!body.phone?.trim()||!body.address?.trim()||!body.city?.trim())return json({error:"Téléphone, ville et adresse de livraison obligatoires."},400);
 const quantities=new Map<string,number>();
 for(const item of items){
  if(!item.productId||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99)return json({error:"Quantité invalide."},400);
  quantities.set(item.productId,(quantities.get(item.productId)||0)+item.quantity);
 }
 if([...quantities.values()].some(q=>q>99))return json({error:"La quantité totale par article ne peut pas dépasser 99."},400);
 let subtotal=0;
 const lines:{id:string;name:string;sku:string|null;price:number;qty:number;total:number;productId:string}[]=[];
 for(const [productId,quantity] of quantities){
  const p=await db.prepare("SELECT id,name,sku,price_minor,stock_quantity,item_type,status FROM products WHERE id=? AND store_id=?").bind(productId,storeId).first<{id:string;name:string;sku:string|null;price_minor:number;stock_quantity:number;item_type:string;status:string}>();
  if(!p||p.status!=="active")return json({error:"Un article n'est plus disponible."},409);
  if(p.item_type!=="service"&&p.stock_quantity<quantity)return json({error:`Stock insuffisant pour ${p.name}.`},409);
  const total=p.price_minor*quantity;
  if(!Number.isSafeInteger(total)||!Number.isSafeInteger(subtotal+total))return json({error:"Le montant de la commande est trop élevé."},400);
  subtotal+=total;lines.push({id:crypto.randomUUID(),name:p.name,sku:p.sku,price:p.price_minor,qty:quantity,total,productId:p.id});
 }
 const id=crypto.randomUUID(),number="MS-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
 const hasLatitude=body.latitude!==undefined&&body.latitude!==null,hasLongitude=body.longitude!==undefined&&body.longitude!==null;if(hasLatitude!==hasLongitude)return json({error:"La position GPS est incomplète."},400);if(hasLatitude&&(!Number.isFinite(body.latitude)||!Number.isFinite(body.longitude)||body.latitude! < -90||body.latitude! > 90||body.longitude! < -180||body.longitude! > 180))return json({error:"Les coordonnées GPS sont invalides."},400);const accuracy=Number.isFinite(body.accuracy)&&body.accuracy!>=0?Math.min(body.accuracy!,100000):null;const address={address:body.address.trim(),city:body.city.trim(),country:"Cameroon",latitude:body.latitude??null,longitude:body.longitude??null};
 const statements=[
  db.prepare("INSERT INTO orders(id,order_number,store_id,user_id,customer_name,customer_email,customer_phone,shipping_address_json,subtotal_minor,total_minor,currency,status,payment_method,payment_status,notes,customer_lat,customer_lng,customer_location_shared_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,'pending','not_configured','pending',?,?,?,?)")
   .bind(id,number,storeId,user.id,body.customerName?.trim()||user.full_name,body.email?.trim()||user.email,body.phone.trim(),JSON.stringify(address),subtotal,subtotal,store.currency,body.notes?.trim()||null,body.latitude??null,body.longitude??null,body.latitude!=null&&body.longitude!=null?new Date().toISOString():null),
  ...lines.map(l=>db.prepare("INSERT INTO order_items(id,order_id,product_id,product_name,sku,unit_price_minor,quantity,line_total_minor) VALUES(?,?,?,?,?,?,?,?)").bind(l.id,id,l.productId,l.name,l.sku,l.price,l.qty,l.total)),
  db.prepare("INSERT INTO notifications(id,store_id,type,title,body,data_json) VALUES(?,?,'new_order','Nouvelle commande',?,?)").bind(crypto.randomUUID(),storeId,`Commande ${number} reçue.`,JSON.stringify({orderId:id})),
  db.prepare("INSERT INTO notifications(id,user_id,type,title,body,data_json) VALUES(?,?,'order_created','Commande enregistrée',?,?)").bind(crypto.randomUUID(),user.id,`Votre commande ${number} a bien été transmise à ${store.name}.`,JSON.stringify({orderId:id,storeId})),
  ...(hasLatitude&&hasLongitude?[db.prepare("INSERT INTO delivery_location_events(id,order_id,actor_user_id,latitude,longitude,accuracy_m) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),id,user.id,body.latitude,body.longitude,accuracy)]:[])
 ];
 try{
  await db.batch(statements);
 }catch{
  return json({error:"La commande n'a pas pu être enregistrée intégralement. Aucun paiement n'a été effectué. Réessayez."},500);
 }
 return json({order:{id,orderNumber:number,status:"pending",totalMinor:subtotal,currency:store.currency,payment:"désactivé — paiement à configurer"}},201);
}
