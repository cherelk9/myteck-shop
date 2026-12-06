/* eslint-disable @typescript-eslint/no-explicit-any */
import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{conversationId:string}>};
async function access(db:any,id:string,userId:string){return db.prepare("SELECT c.*,m.role FROM conversations c LEFT JOIN store_memberships m ON m.store_id=c.store_id AND m.user_id=? AND m.status='active' WHERE c.id=? AND (c.customer_user_id=? OR m.role IN ('owner','admin','manager','staff'))").bind(userId,id,userId).first();}
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {conversationId}=await ctx.params;const db=await getDb();
 if(!await access(db,conversationId,user.id))return json({error:"Accès refusé."},403);
 const rows=await db.prepare("SELECT id,sender_kind,body,created_at FROM messages WHERE conversation_id=? ORDER BY created_at ASC LIMIT 200").bind(conversationId).all();
 return json({messages:rows.results});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {conversationId}=await ctx.params;const body=await request.json() as {message?:string};
 const message=body.message?.trim();if(!message||message.length>3000)return json({error:"Message invalide."},400);
 const db=await getDb();const conv=await access(db,conversationId,user.id);
 if(!conv)return json({error:"Accès refusé."},403);
 if(conv.status!=="open")return json({error:"Cette conversation est clôturée."},409);
 const sender=conv.customer_user_id===user.id?"customer":"seller";
 const statements=[
  db.prepare("INSERT INTO messages(id,conversation_id,sender_user_id,sender_kind,body) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),conversationId,user.id,sender,message),
  db.prepare("UPDATE conversations SET last_message_at=datetime('now') WHERE id=? AND status='open'").bind(conversationId)
 ];
 if(sender==="customer")statements.push(db.prepare("INSERT INTO notifications(id,store_id,type,title,body,data_json) VALUES(?,?,'new_message','Nouveau message client',?,?)").bind(crypto.randomUUID(),conv.store_id,message.slice(0,120),JSON.stringify({conversationId})));
 else if(conv.customer_user_id)statements.push(db.prepare("INSERT INTO notifications(id,user_id,type,title,body,data_json) VALUES(?,?,'new_message','Réponse de la boutique',?,?)").bind(crypto.randomUUID(),conv.customer_user_id,message.slice(0,120),JSON.stringify({conversationId})));
 try{await db.batch(statements);}catch{return json({error:"Le message n'a pas pu être envoyé. Réessayez."},500);}
 return json({sent:true},201);
}