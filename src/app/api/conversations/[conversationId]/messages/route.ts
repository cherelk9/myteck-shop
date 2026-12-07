import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{conversationId:string}>};
async function access(db:Awaited<ReturnType<typeof getDb>>,id:string,userId:string){
 return db.prepare("SELECT c.*,s.owner_user_id FROM conversations c JOIN stores s ON s.id=c.store_id WHERE c.id=? AND (c.customer_user_id=? OR s.owner_user_id=?)").bind(id,userId,userId).first<{id:string;store_id:string;customer_user_id:string|null;customer_name:string;status:string;owner_user_id:string}>();
}
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {conversationId}=await ctx.params;const db=await getDb();const conv=await access(db,conversationId,user.id);
 if(!conv)return json({error:"Accès refusé."},403);
 const sender=conv.customer_user_id===user.id?"customer":"seller";
 await db.prepare("UPDATE messages SET read_at=datetime('now') WHERE conversation_id=? AND sender_kind<>? AND read_at IS NULL").bind(conversationId,sender).run();
 const rows=await db.prepare("SELECT id,sender_user_id,sender_kind,body,read_at,created_at FROM messages WHERE conversation_id=? AND created_at>datetime('now','-24 hours') ORDER BY created_at ASC LIMIT 200").bind(conversationId).all();
 const typing=await db.prepare("SELECT 1 AS active FROM conversation_typing WHERE conversation_id=? AND user_id<>? AND typing_until>datetime('now') LIMIT 1").bind(conversationId,user.id).first();
 return json({messages:rows.results,typing:Boolean(typing)});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {conversationId}=await ctx.params;const body=await request.json() as {message?:string};
 const message=body.message?.trim();if(!message||message.length>3000)return json({error:"Message invalide (3000 caractères maximum)."},400);
 const db=await getDb();const conv=await access(db,conversationId,user.id);
 if(!conv)return json({error:"Accès refusé."},403);
 if(conv.status!=="open")return json({error:"Cette conversation est clôturée."},409);
 const sender=conv.customer_user_id===user.id?"customer":"seller";
 const recipient=sender==="customer"?conv.owner_user_id:conv.customer_user_id;
 const statements=[
  db.prepare("INSERT INTO messages(id,conversation_id,sender_user_id,sender_kind,body) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),conversationId,user.id,sender,message),
  db.prepare("UPDATE conversations SET last_message_at=datetime('now') WHERE id=? AND status='open'").bind(conversationId),
  db.prepare("DELETE FROM conversation_typing WHERE conversation_id=? AND user_id=?").bind(conversationId,user.id)
 ];
 if(recipient)statements.push(db.prepare("INSERT INTO notifications(id,user_id,type,title,body,data_json) VALUES(?,?,'new_message',?,?,?)").bind(crypto.randomUUID(),recipient,sender==="customer"?"Nouveau message client":"Réponse de la boutique",message.slice(0,120),JSON.stringify({conversationId,storeId:conv.store_id})));
 try{await db.batch(statements);}catch{return json({error:"Le message n'a pas pu être envoyé. Réessayez."},500);}
 return json({sent:true},201);
}
