import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{orderId:string}>};
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {orderId}=await ctx.params;const db=await getDb();
 const order=await db.prepare("SELECT id,order_number,status,created_at,confirmed_at,store_id FROM orders WHERE id=? AND user_id=?").bind(orderId,user.id).first<Record<string,unknown>>();
 if(!order)return json({error:"Commande introuvable."},404);
 const [events,items]=await Promise.all([
  db.prepare("SELECT status,note,created_at FROM order_status_events WHERE order_id=? ORDER BY created_at ASC").bind(orderId).all(),
  db.prepare("SELECT product_id,product_name,quantity,unit_price_minor FROM order_items WHERE order_id=?").bind(orderId).all()
 ]);
 return json({order,events:events.results,items:items.results});
}
