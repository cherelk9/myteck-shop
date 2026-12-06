import {currentUser,getDb,json} from "@/lib/shop";
export const dynamic="force-dynamic";
type NotificationRow={id:string;type:string;title:string;body:string;data_json:string|null;read_at:string|null;created_at:string};
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const db=await getDb();
 const stores=await db.prepare("SELECT store_id FROM store_memberships WHERE user_id=? AND status='active'").bind(user.id).all<{store_id:string}>();
 const ids=[...new Set(stores.results.map(x=>x.store_id))];
 const personal=await db.prepare("SELECT id,type,title,body,data_json,read_at,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all<NotificationRow>();
 const shared=ids.length?await db.prepare("SELECT id,type,title,body,data_json,read_at,created_at FROM notifications WHERE store_id IN ("+ids.map(() => "?").join(",")+") ORDER BY created_at DESC LIMIT 50").bind(...ids).all<NotificationRow>():{results:[] as NotificationRow[]};
 const unique=new Map<string,NotificationRow>();
 for(const notification of [...personal.results,...shared.results]){
  if(!unique.has(notification.id))unique.set(notification.id,notification);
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
 if(body.all){
  await db.prepare("UPDATE notifications SET read_at=datetime('now') WHERE user_id=? AND read_at IS NULL").bind(user.id).run();
  if(ids.length)await db.prepare("UPDATE notifications SET read_at=datetime('now') WHERE store_id IN ("+ids.map(() => "?").join(",")+") AND read_at IS NULL").bind(...ids).run();
 }else{
  await db.prepare("UPDATE notifications SET read_at=datetime('now') WHERE id=? AND user_id=?").bind(body.id,user.id).run();
  if(ids.length)await db.prepare("UPDATE notifications SET read_at=datetime('now') WHERE id=? AND store_id IN ("+ids.map(() => "?").join(",")+")").bind(body.id,...ids).run();
 }
 return json({updated:true});
}