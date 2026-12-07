import {currentUser,getDb,json} from "@/lib/shop";
export const dynamic="force-dynamic";
type NotificationRow={id:string;type:string;title:string;body:string;data_json:string|null;read_at:string|null;created_at:string};
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const db=await getDb();
 const stores=await db.prepare("SELECT store_id FROM store_memberships WHERE user_id=? AND status='active'").bind(user.id).all<{store_id:string}>();
 const ids=[...new Set(stores.results.map(x=>x.store_id))];
 const personal=await db.prepare("SELECT n.id,n.type,n.title,n.body,n.data_json,n.read_at,n.created_at FROM notifications n WHERE n.user_id=? AND NOT EXISTS (SELECT 1 FROM notification_dismissals d WHERE d.notification_id=n.id AND d.user_id=?) ORDER BY n.created_at DESC LIMIT 50").bind(user.id,user.id).all<NotificationRow>();
 const placeholders=ids.map(()=>" ?").join(",").replaceAll(" ","");
 const shared=ids.length?await db.prepare("SELECT n.id,n.type,n.title,n.body,n.data_json,COALESCE(nr.read_at,n.read_at) AS read_at,n.created_at FROM notifications n LEFT JOIN notification_reads nr ON nr.notification_id=n.id AND nr.user_id=? WHERE n.store_id IN ("+placeholders+") AND NOT EXISTS (SELECT 1 FROM notification_dismissals d WHERE d.notification_id=n.id AND d.user_id=?) ORDER BY n.created_at DESC LIMIT 50").bind(user.id,...ids,user.id).all<NotificationRow>():{results:[] as NotificationRow[]};
 const unique=new Map<string,NotificationRow>();
 for(const n of [...personal.results,...shared.results]){
  let key=n.id;
  if(n.type==="new_order"||n.type==="order_created"){
   try{const orderId=(JSON.parse(n.data_json||"{}") as {orderId?:string}).orderId;if(orderId)key="order:"+orderId;}catch{}
  }
  const previous=unique.get(key);
  if(!previous||(n.type==="new_order"&&previous.type==="order_created"))unique.set(key,n);
 }
 const notifications=[...unique.values()].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))).slice(0,75);
 return json({notifications});
}
export async function PATCH(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const body=await request.json() as {id?:string;all?:boolean};
 if(!body.all&&!body.id)return json({error:"Notification manquante."},400);
 const db=await getDb();
 const stores=await db.prepare("SELECT store_id FROM store_memberships WHERE user_id=? AND status='active'").bind(user.id).all<{store_id:string}>();
 const ids=[...new Set(stores.results.map(x=>x.store_id))];
 const placeholders=ids.map(()=>" ?").join(",").replaceAll(" ","");
 if(body.all){
  await db.prepare("UPDATE notifications SET read_at=datetime('now') WHERE user_id=? AND read_at IS NULL").bind(user.id).run();
  if(ids.length)await db.prepare("INSERT INTO notification_reads(notification_id,user_id) SELECT id,? FROM notifications WHERE store_id IN ("+placeholders+") ON CONFLICT(notification_id,user_id) DO UPDATE SET read_at=datetime('now')").bind(user.id,...ids).run();
 }else{
  await db.prepare("UPDATE notifications SET read_at=datetime('now') WHERE id=? AND user_id=?").bind(body.id,user.id).run();
  if(ids.length)await db.prepare("INSERT INTO notification_reads(notification_id,user_id) SELECT id,? FROM notifications WHERE id=? AND store_id IN ("+placeholders+") ON CONFLICT(notification_id,user_id) DO UPDATE SET read_at=datetime('now')").bind(user.id,body.id,...ids).run();
 }
 return json({updated:true});
}
export async function DELETE(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const body=await request.json() as {id?:string;all?:boolean};
 if(!body.all&&!body.id)return json({error:"Notification manquante."},400);
 const db=await getDb();
 const stores=await db.prepare("SELECT store_id FROM store_memberships WHERE user_id=? AND status='active'").bind(user.id).all<{store_id:string}>();
 const ids=[...new Set(stores.results.map(x=>x.store_id))];
 const placeholders=ids.map(()=>" ?").join(",").replaceAll(" ","");
 if(body.all){
  await db.prepare("DELETE FROM notifications WHERE user_id=? AND store_id IS NULL").bind(user.id).run();
  if(ids.length)await db.prepare("INSERT OR IGNORE INTO notification_dismissals(notification_id,user_id) SELECT id,? FROM notifications WHERE store_id IN ("+placeholders+")").bind(user.id,...ids).run();
 }else{
  await db.prepare("DELETE FROM notifications WHERE id=? AND user_id=? AND store_id IS NULL").bind(body.id,user.id).run();
  if(ids.length)await db.prepare("INSERT OR IGNORE INTO notification_dismissals(notification_id,user_id) SELECT id,? FROM notifications WHERE id=? AND store_id IN ("+placeholders+")").bind(user.id,body.id,...ids).run();
 }
 return json({deleted:true});
}
