/* eslint-disable @typescript-eslint/no-explicit-any */
import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{orderId:string}>};
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {orderId}=await ctx.params;const db=await getDb();
 const order=await db.prepare("SELECT o.*,s.name AS store_name,s.currency AS store_currency FROM orders o JOIN stores s ON s.id=o.store_id JOIN store_memberships m ON m.store_id=s.id WHERE o.id=? AND m.user_id=? AND m.status='active' AND m.role IN ('owner','admin','manager')").bind(orderId,user.id).first<any>();
 if(!order)return json({error:"Commande introuvable ou accès refusé."},404);
 if(order.status==="cancelled")return json({error:"Cette commande est annulée."},409);
 if(order.status!=="pending")return json({error:"Cette commande a déjà été traitée."},409);
 const lines=(await db.prepare("SELECT oi.*,p.stock_quantity,p.item_type FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?").bind(orderId).all<any>()).results;
 for(const l of lines){if(l.product_id&&l.item_type!=="service"&&l.stock_quantity<l.quantity)return json({error:`Stock insuffisant pour ${l.product_name}.`},409);}
 for(const l of lines){if(l.product_id&&l.item_type!=="service"){await db.prepare("UPDATE products SET stock_quantity=stock_quantity-?,updated_at=datetime('now') WHERE id=? AND store_id=?").bind(l.quantity,l.product_id,order.store_id).run();await db.prepare("INSERT INTO inventory_movements(id,product_id,quantity_delta,reason,reference_id,actor_user_id,store_id) VALUES(?,?,?,'order_confirmed',?,?,?)").bind(crypto.randomUUID(),l.product_id,-l.quantity,orderId,user.id,order.store_id).run();}}
 const branding=await db.prepare("SELECT * FROM store_branding WHERE store_id=?").bind(order.store_id).first<any>();
 const storeSnapshot={name:branding?.display_name||order.store_name,legalName:branding?.legal_name||order.store_name,logoUrl:branding?.logo_url||null,primaryColor:branding?.primary_color||"#182018",accentColor:branding?.accent_color||"#c8f169",address:branding?.address||null,city:branding?.city||null,country:branding?.country||"Cameroon",phone:branding?.phone||null,email:branding?.email||null,taxNumber:branding?.tax_number||null,footer:branding?.invoice_footer||null};
 const customer=JSON.parse(order.shipping_address_json||"{}");
 const invoiceId=crypto.randomUUID(),prefix=branding?.invoice_prefix||"FACT",count=await db.prepare("SELECT COUNT(*) AS n FROM invoices WHERE store_id=?").bind(order.store_id).first<{n:number}>();
 const invoiceNumber=`${prefix}-${new Date().getFullYear()}-${String((count?.n||0)+1).padStart(5,"0")}`;
 await db.prepare("UPDATE orders SET status='confirmed',confirmed_at=datetime('now'),invoice_id=?,updated_at=datetime('now') WHERE id=? AND status='pending'").bind(invoiceId,orderId).run();
 await db.prepare("INSERT INTO invoices(id,store_id,order_id,invoice_number,currency,subtotal_minor,shipping_minor,discount_minor,total_minor,customer_snapshot_json,store_snapshot_json,lines_snapshot_json) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
 .bind(invoiceId,order.store_id,orderId,invoiceNumber,order.currency,order.subtotal_minor,order.shipping_minor,order.discount_minor,order.total_minor,JSON.stringify({name:order.customer_name,email:order.customer_email,phone:order.customer_phone,...customer}),JSON.stringify(storeSnapshot),JSON.stringify(lines.map((l:any)=>({name:l.product_name,sku:l.sku,unitPriceMinor:l.unit_price_minor,quantity:l.quantity,totalMinor:l.line_total_minor})))).run();
 await db.prepare("INSERT INTO notifications(id,user_id,type,title,body,data_json) VALUES(?,?,'order_confirmed','Commande confirmée',?,?)").bind(crypto.randomUUID(),order.user_id,`Votre commande ${order.order_number} est confirmée. Votre facture est disponible.`,JSON.stringify({orderId,invoiceId})).run();
 return json({confirmed:true,invoice:{id:invoiceId,number:invoiceNumber,url:`/factures/${invoiceId}`}});
}