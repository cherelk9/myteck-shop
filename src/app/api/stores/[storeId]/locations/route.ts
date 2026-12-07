import {currentUser,getDb,json} from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{storeId:string}>};
export async function DELETE(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {storeId}=await ctx.params;
 const body=await request.json().catch(()=>({})) as {orderId?:string;all?:boolean};
 if(!body.all&&!body.orderId)return json({error:"Précisez la commande ou demandez l’effacement complet."},400);
 const db=await getDb();
 const member=await db.prepare("SELECT 1 FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager')").bind(storeId,user.id).first();
 if(!member)return json({error:"Seul le propriétaire ou un gestionnaire autorisé peut effacer les positions de cette boutique."},403);
 if(body.orderId){
  const order=await db.prepare("SELECT id FROM orders WHERE id=? AND store_id=?").bind(body.orderId,storeId).first<{id:string}>();
  if(!order)return json({error:"Commande introuvable dans cette boutique."},404);
  await db.batch([
   db.prepare("DELETE FROM delivery_location_events WHERE order_id=?").bind(body.orderId),
   db.prepare("UPDATE orders SET customer_lat=NULL,customer_lng=NULL,customer_location_shared_at=NULL,delivery_lat=NULL,delivery_lng=NULL,delivery_location_updated_at=NULL,delivery_note=NULL WHERE id=? AND store_id=?").bind(body.orderId,storeId),
   db.prepare("UPDATE notifications SET data_json=CASE WHEN json_valid(data_json) THEN json_remove(data_json,'$.latitude','$.longitude') ELSE data_json END WHERE store_id=? AND type='location_update' AND CASE WHEN json_valid(data_json) THEN json_extract(data_json,'$.orderId') ELSE NULL END=?").bind(storeId,body.orderId)
  ]);
  return json({deleted:true,scope:"order"});
 }
 await db.batch([
  db.prepare("DELETE FROM delivery_location_events WHERE order_id IN (SELECT id FROM orders WHERE store_id=?)").bind(storeId),
  db.prepare("UPDATE orders SET customer_lat=NULL,customer_lng=NULL,customer_location_shared_at=NULL,delivery_lat=NULL,delivery_lng=NULL,delivery_location_updated_at=NULL,delivery_note=NULL WHERE store_id=?").bind(storeId),
  db.prepare("UPDATE notifications SET data_json=CASE WHEN json_valid(data_json) THEN json_remove(data_json,'$.latitude','$.longitude') ELSE data_json END WHERE store_id=? AND type='location_update'").bind(storeId)
 ]);
 return json({deleted:true,scope:"store"});
}
