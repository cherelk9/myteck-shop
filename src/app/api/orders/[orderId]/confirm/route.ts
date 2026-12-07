/* eslint-disable @typescript-eslint/no-explicit-any */
import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{orderId:string}>};
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {orderId}=await ctx.params;const db=await getDb();
 const order=await db.prepare("SELECT o.*,s.name AS store_name FROM orders o JOIN stores s ON s.id=o.store_id JOIN store_memberships m ON m.store_id=s.id WHERE o.id=? AND m.user_id=? AND m.status='active' AND m.role IN ('owner','admin','manager')").bind(orderId,user.id).first<any>();
 if(!order)return json({error:"Commande introuvable ou accès refusé."},404);
 if(order.status==="cancelled")return json({error:"Cette commande est annulée."},409);
 if(order.status!=="pending")return json({error:"Cette commande a déjà été traitée."},409);
 const lines=(await db.prepare("SELECT oi.*,p.stock_quantity,p.item_type,p.store_id AS product_store_id FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?").bind(orderId).all<any>()).results;
 const stockLines=lines.filter((l:any)=>l.product_id&&l.item_type!=="service");
 for(const l of stockLines){
  if(!l.product_store_id||l.product_store_id!==order.store_id||l.stock_quantity<l.quantity)return json({error:`Stock insuffisant ou article indisponible : ${l.product_name}.`},409);
 }
 const branding=await db.prepare("SELECT * FROM store_branding WHERE store_id=?").bind(order.store_id).first<any>();
 const storeSnapshot={name:branding?.display_name||order.store_name,legalName:branding?.legal_name||order.store_name,logoUrl:branding?.logo_url||null,primaryColor:branding?.primary_color||"#182018",accentColor:branding?.accent_color||"#c8f169",address:branding?.address||null,city:branding?.city||null,country:branding?.country||"Cameroon",phone:branding?.phone||null,email:branding?.email||null,taxNumber:branding?.tax_number||null,footer:branding?.invoice_footer||null};
 const customer=JSON.parse(order.shipping_address_json||"{}");
 const invoiceId=crypto.randomUUID(),prefix=branding?.invoice_prefix||"FACT";
 const count=await db.prepare("SELECT COUNT(*) AS n FROM invoices WHERE store_id=?").bind(order.store_id).first<{n:number}>();
 const invoiceNumber=`${prefix}-${new Date().getFullYear()}-${String((count?.n||0)+1).padStart(5,"0")}-${invoiceId.slice(0,4).toUpperCase()}`;
 const statements:any[]=[];
 statements.push(db.prepare(`UPDATE orders AS o SET status='confirmed',confirmed_at=datetime('now'),invoice_id=?,updated_at=datetime('now')
  WHERE o.id=? AND o.store_id=? AND o.status='pending'
  AND NOT EXISTS (
   SELECT 1 FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id
   WHERE oi.order_id=o.id AND oi.product_id IS NOT NULL
   AND COALESCE(p.item_type,'product')!='service'
   AND (p.id IS NULL OR p.store_id!=o.store_id OR p.stock_quantity<oi.quantity)
  )`).bind(invoiceId,orderId,order.store_id));
 if(stockLines.length){
  const owner = await db.prepare("SELECT user_id FROM store_memberships WHERE store_id=? AND role='owner' AND status='active' ORDER BY created_at LIMIT 1")
    .bind(order.store_id).first<{ user_id: string }>();
  const grouped = new Map<string, any>();
  for (const line of stockLines) {
   const previous = grouped.get(line.product_id);
   if (previous) previous.quantity += Number(line.quantity);
   else grouped.set(line.product_id, { ...line, quantity: Number(line.quantity) });
  }
  for (const line of grouped.values()) {
   const remaining = Number(line.stock_quantity) - line.quantity;
   if (remaining === 0) {
    statements.push(db.prepare("INSERT INTO notifications(id,store_id,user_id,type,title,body,data_json) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=? AND status='confirmed' AND invoice_id=?)")
     .bind(crypto.randomUUID(), order.store_id, owner?.user_id || null, "stock_out", "Produit en rupture de stock", `Le stock de « ${line.product_name} » est épuisé. Le produit a été retiré automatiquement du catalogue public.`, JSON.stringify({ productId: line.product_id, productName: line.product_name, remaining: 0 }), orderId, invoiceId));
   } else if (remaining > 0 && remaining < 3 && owner) {
    const alreadyAlerted = await db.prepare("SELECT id FROM notifications WHERE user_id=? AND type='stock_low' AND data_json LIKE ? LIMIT 1")
     .bind(owner.user_id, `%"productId":"${line.product_id}"%`).first();
    if (!alreadyAlerted) {
     statements.push(db.prepare("INSERT INTO notifications(id,store_id,user_id,type,title,body,data_json) SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=? AND status='confirmed' AND invoice_id=?)")
      .bind(crypto.randomUUID(), order.store_id, owner.user_id, "stock_low", "Stock bientôt épuisé", `Il ne reste que ${remaining} unité(s) de « ${line.product_name} ». Pensez à réapprovisionner votre boutique.`, JSON.stringify({ productId: line.product_id, productName: line.product_name, remaining }), orderId, invoiceId));
    }
   }
  }
  const cases=stockLines.map(()=> "WHEN ? THEN ?").join(" ");
  const ids=stockLines.map(()=>"?").join(",");
  const params:any[]=[];for(const l of stockLines)params.push(l.product_id,l.quantity);
  params.push(order.store_id,...stockLines.map((l:any)=>l.product_id),orderId,invoiceId);
  statements.push(db.prepare(`UPDATE products SET stock_quantity=stock_quantity-CASE id ${cases} ELSE 0 END,updated_at=datetime('now')
   WHERE store_id=? AND id IN (${ids})
   AND EXISTS (SELECT 1 FROM orders WHERE id=? AND status='confirmed' AND invoice_id=?)`).bind(...params));
  for(const l of stockLines){
   statements.push(db.prepare("INSERT INTO inventory_movements(id,product_id,quantity_delta,reason,reference_id,actor_user_id,store_id) SELECT ?,?,?, 'order_confirmed',?,?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=? AND status='confirmed' AND invoice_id=?)")
    .bind(crypto.randomUUID(),l.product_id,-l.quantity,orderId,user.id,order.store_id,orderId,invoiceId));
  }
 }
 statements.push(db.prepare(`INSERT INTO invoices(id,store_id,order_id,invoice_number,currency,subtotal_minor,shipping_minor,discount_minor,total_minor,customer_snapshot_json,store_snapshot_json,lines_snapshot_json)
  SELECT ?,?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=? AND status='confirmed' AND invoice_id=?)`)
  .bind(invoiceId,order.store_id,orderId,invoiceNumber,order.currency,order.subtotal_minor,order.shipping_minor,order.discount_minor,order.total_minor,JSON.stringify({name:order.customer_name,email:order.customer_email,phone:order.customer_phone,...customer}),JSON.stringify(storeSnapshot),JSON.stringify(lines.map((l:any)=>({name:l.product_name,sku:l.sku,unitPriceMinor:l.unit_price_minor,quantity:l.quantity,totalMinor:l.line_total_minor}))),orderId,invoiceId));
 statements.push(db.prepare(`INSERT INTO notifications(id,user_id,type,title,body,data_json)
  SELECT ?,?,'order_confirmed','Commande confirmée',?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=? AND status='confirmed' AND invoice_id=?)`)
  .bind(crypto.randomUUID(),order.user_id,`Votre commande ${order.order_number} est confirmée. Votre facture est disponible.`,JSON.stringify({orderId,invoiceId}),orderId,invoiceId));
 try{
  const results=await db.batch<any>(statements);
  if(!results[0]?.meta?.changes)return json({error:"La commande a déjà été traitée ou le stock n'est plus suffisant. Actualisez la page."},409);
 }catch{
  return json({error:"La confirmation n'a pas pu être terminée. Le stock et la commande restent inchangés ; réessayez."},500);
 }
 return json({confirmed:true,invoice:{id:invoiceId,number:invoiceNumber,url:`/factures/${invoiceId}`}});
}
