import { currentUser,getDb,json } from "@/lib/shop";
import { publicVapidKey } from "@/lib/web-push";
export const dynamic="force-dynamic";
type SubscriptionBody={endpoint?:string;expirationTime?:number|null;keys?:{p256dh?:string;auth?:string}};
export async function POST(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 if(!await publicVapidKey())return json({error:"Les notifications Push ne sont pas encore configurées."},503);
 const body=await request.json() as SubscriptionBody;
 if(!body.endpoint||!body.endpoint.startsWith("https://")||!body.keys?.p256dh||!body.keys?.auth)return json({error:"Abonnement Push invalide."},400);
 const db=await getDb();const id=crypto.randomUUID();
 await db.prepare(`INSERT INTO push_subscriptions(id,user_id,endpoint,subscription_json) VALUES(?,?,?,?)
 ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,subscription_json=excluded.subscription_json,updated_at=datetime('now')`)
 .bind(id,user.id,body.endpoint,JSON.stringify(body)).run();
 return json({subscribed:true});
}
export async function DELETE(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const body=await request.json() as {endpoint?:string};
 if(!body.endpoint)return json({error:"Abonnement manquant."},400);
 const db=await getDb();await db.prepare("DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?").bind(body.endpoint,user.id).run();
 return json({unsubscribed:true});
}
