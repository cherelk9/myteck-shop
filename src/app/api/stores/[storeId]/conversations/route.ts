import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{storeId:string}>};
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {storeId}=await ctx.params;const db=await getDb();
 const owner=await db.prepare("SELECT id FROM stores WHERE id=? AND owner_user_id=?").bind(storeId,user.id).first();
 if(!owner)return json({error:"Seul le propriétaire peut consulter cette boîte de réception."},403);
 const rows=await db.prepare(`SELECT c.id,c.customer_name,c.subject,c.status,c.last_message_at,
  (SELECT body FROM messages m WHERE m.conversation_id=c.id AND m.created_at>datetime('now','-24 hours') ORDER BY created_at DESC LIMIT 1) AS last_message,
  (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_kind='customer' AND m.read_at IS NULL AND m.created_at>datetime('now','-24 hours')) AS unread_count
  FROM conversations c WHERE c.store_id=? AND c.last_message_at>datetime('now','-24 hours') ORDER BY c.last_message_at DESC LIMIT 200`).bind(storeId).all();
 return json({conversations:rows.results});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connectez-vous pour écrire à une boutique."},401);
 const {storeId}=await ctx.params;const body=await request.json() as {message?:string;subject?:string};
 const message=body.message?.trim();if(!message||message.length>3000)return json({error:"Écrivez un message (3000 caractères maximum)."},400);
 const db=await getDb();
 const store=await db.prepare("SELECT id,name,owner_user_id FROM stores WHERE id=? AND status='active'").bind(storeId).first<{id:string;name:string;owner_user_id:string}>();
 if(!store)return json({error:"Boutique introuvable."},404);
 if(store.owner_user_id===user.id)return json({error:"Vous ne pouvez pas ouvrir une conversation client avec votre propre boutique."},403);
 const id=crypto.randomUUID();
 try{
  await db.batch([
   db.prepare("INSERT INTO conversations(id,store_id,customer_user_id,customer_name,subject) VALUES(?,?,?,?,?)").bind(id,storeId,user.id,user.full_name,body.subject?.trim().slice(0,120)||"Message client"),
   db.prepare("INSERT INTO messages(id,conversation_id,sender_user_id,sender_kind,body) VALUES(?,?,?,'customer',?)").bind(crypto.randomUUID(),id,user.id,message),
   db.prepare("INSERT INTO notifications(id,user_id,type,title,body,data_json) VALUES(?,?,'new_message','Nouveau message client',?,?)").bind(crypto.randomUUID(),store.owner_user_id,"Message de "+user.full_name+" · "+store.name,JSON.stringify({conversationId:id,storeId}))
  ]);
 }catch{return json({error:"Le message n'a pas pu être envoyé. Réessayez."},500);}
 return json({conversationId:id},201);
}
