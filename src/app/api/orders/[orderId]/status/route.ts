import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{orderId:string}>};
const allowed:Record<string,string[]>={confirmed:["processing"],processing:["shipped"],shipped:["delivered"]};
const labels:Record<string,string>={processing:"Préparation en cours",shipped:"Commande expédiée",delivered:"Commande livrée"};
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {orderId}=await ctx.params,body=await request.json() as {status?:string;note?:string},db=await getDb();
 if(!body.status||!["processing","shipped","delivered"].includes(body.status))return json({error:"Statut invalide."},400);
 const order=await db.prepare(`SELECT o.id,o.status,o.store_id,o.user_id,o.order_number FROM orders o JOIN store_memberships m ON m.store_id=o.store_id
 WHERE o.id=? AND m.user_id=? AND m.status='active' AND m.role IN ('owner','admin','manager') LIMIT 1`).bind(orderId,user.id).first<{id:string;status:string;store_id:string;user_id:string;order_number:string}>();
 if(!order)return json({error:"Commande introuvable ou accès refusé."},404);
 if(!(allowed[order.status]||[]).includes(body.status))return json({error:"Cette transition de statut n'est pas autorisée."},409);
 const note=body.note?.trim().slice(0,300)||labels[body.status];
 try{await db.batch([
  db.prepare("UPDATE orders SET status=?,updated_at=datetime('now') WHERE id=? AND status=?").bind(body.status,orderId,order.status),
  db.prepare("INSERT INTO order_status_events(id,order_id,store_id,actor_user_id,status,note) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),orderId,order.store_id,user.id,body.status,note),
  db.prepare("INSERT INTO notifications(id,user_id,type,title,body,data_json) VALUES(?,?,'order_status','Mise à jour de votre commande',?,?)").bind(crypto.randomUUID(),order.user_id,`La commande ${order.order_number} : ${labels[body.status].toLowerCase()}.`,JSON.stringify({orderId}))
 ]);}catch{return json({error:"Impossible d'enregistrer la mise à jour."},500);}
 return json({updated:true,status:body.status});
}
