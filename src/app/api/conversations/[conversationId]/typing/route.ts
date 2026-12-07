import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{conversationId:string}>};
async function canAccess(db:Awaited<ReturnType<typeof getDb>>,id:string,userId:string){
 return db.prepare("SELECT c.id FROM conversations c JOIN stores s ON s.id=c.store_id WHERE c.id=? AND (c.customer_user_id=? OR s.owner_user_id=?)").bind(id,userId,userId).first();
}
export async function GET(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {conversationId}=await ctx.params;const db=await getDb();
 if(!await canAccess(db,conversationId,user.id))return json({error:"Accès refusé."},403);
 const row=await db.prepare("SELECT 1 AS active FROM conversation_typing WHERE conversation_id=? AND user_id<>? AND typing_until>datetime('now') LIMIT 1").bind(conversationId,user.id).first();
 return json({typing:Boolean(row)});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {conversationId}=await ctx.params;const body=await request.json() as {typing?:boolean};const db=await getDb();
 if(!await canAccess(db,conversationId,user.id))return json({error:"Accès refusé."},403);
 if(body.typing){
  await db.prepare("INSERT INTO conversation_typing(conversation_id,user_id,typing_until,updated_at) VALUES(?,?,datetime('now','+6 seconds'),datetime('now')) ON CONFLICT(conversation_id,user_id) DO UPDATE SET typing_until=datetime('now','+6 seconds'),updated_at=datetime('now')").bind(conversationId,user.id).run();
 }else{
  await db.prepare("DELETE FROM conversation_typing WHERE conversation_id=? AND user_id=?").bind(conversationId,user.id).run();
 }
 return json({updated:true});
}
