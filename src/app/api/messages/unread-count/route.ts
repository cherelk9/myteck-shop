import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const db=await getDb();
 const row=await db.prepare(`SELECT
  (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id=m.conversation_id JOIN stores s ON s.id=c.store_id WHERE s.owner_user_id=? AND m.sender_kind='customer' AND m.read_at IS NULL AND m.created_at>datetime('now','-24 hours')) +
  (SELECT COUNT(*) FROM messages m JOIN conversations c ON c.id=m.conversation_id WHERE c.customer_user_id=? AND m.sender_kind='seller' AND m.read_at IS NULL AND m.created_at>datetime('now','-24 hours')) AS unread_count`).bind(user.id,user.id).first<{unread_count:number}>();
 return json({unreadCount:Number(row?.unread_count||0)});
}
