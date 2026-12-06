/* eslint-disable @typescript-eslint/no-explicit-any */
import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{invoiceId:string}>};
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {invoiceId}=await ctx.params;const db=await getDb();
 const invoice=await db.prepare(`SELECT i.* FROM invoices i JOIN orders o ON o.id=i.order_id LEFT JOIN store_memberships m ON m.store_id=i.store_id AND m.user_id=? AND m.status='active' WHERE i.id=? AND (o.user_id=? OR m.role IN ('owner','admin','manager'))`).bind(user.id,invoiceId,user.id).first<any>();
 if(!invoice)return json({error:"Facture introuvable."},404);
 return json({invoice:{id:invoice.id,number:invoice.invoice_number,currency:invoice.currency,subtotalMinor:invoice.subtotal_minor,shippingMinor:invoice.shipping_minor,discountMinor:invoice.discount_minor,totalMinor:invoice.total_minor,customer:JSON.parse(invoice.customer_snapshot_json),store:JSON.parse(invoice.store_snapshot_json),lines:JSON.parse(invoice.lines_snapshot_json),issuedAt:invoice.issued_at}});
}