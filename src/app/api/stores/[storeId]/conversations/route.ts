import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{storeId:string}>};
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {storeId}=await ctx.params;const db=await getDb();
 const member=await db.prepare("SELECT role FROM store_memberships WHERE store_id=? AND user_id=? AND status='active'").bind(storeId,user.id).first<{role:string}>();
 if(!member)return json({error:"Accès refusé."},403);
 const rows=await db.prepare("SELECT c.id,c.customer_name,c.subject,c.status,c.last_message_at,(SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY created_at DESC LIMIT 1) AS last_message FROM conversations c WHERE c.store_id=? ORDER BY c.last_message_at DESC LIMIT 100").bind(storeId).all();
 return json({conversations:rows.results});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {storeId}=await ctx.params;const body=await request.json() as {message?:string;subject?:string};
 const message=body.message?.trim();if(!message||message.length>3000)return json({error:"Écrivez un message (3000 caractères maximum)."},400);
 const db=await getDb();
 const store=await db.prepare("SELECT name FROM stores WHERE id=? AND status='active'").bind(storeId).first<{name:string}>();
 if(!store)return json({error:"Boutique introuvable."},404);
 const id=crypto.randomUUID();
 try{
  await db.batch([
   db.prepare("INSERT INTO conversations(id,store_id,customer_user_id,customer_name,subject) VALUES(?,?,?,?,?)").bind(id,storeId,user.id,user.full_name,body.subject?.trim().slice(0,120)||"Message client"),
   db.prepare("INSERT INTO messages(id,conversation_id,sender_user_id,sender_kind,body) VALUES(?,?,?,'customer',?)").bind(crypto.randomUUID(),id,user.id,message),
   db.prepare("INSERT INTO notifications(id,store_id,type,title,body,data_json) VALUES(?,?,'new_message','Nouveau message',?,?)").bind(crypto.randomUUID(),storeId,`Message de ${user.full_name}`,JSON.stringify({conversationId:id}))
  ]);
 }catch{return json({error:"Le message n'a pas pu être envoyé. Réessayez."},500);}
 return json({conversationId:id},201);
}