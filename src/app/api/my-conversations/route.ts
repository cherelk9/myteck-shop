import { currentUser,getDb,json } from "@/lib/shop";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const db=await getDb();
 const rows=await db.prepare(`SELECT c.id,c.store_id,c.customer_name,c.subject,c.status,c.last_message_at,s.name AS store_name,
  (SELECT body FROM messages m WHERE m.conversation_id=c.id AND m.created_at>datetime('now','-24 hours') ORDER BY created_at DESC LIMIT 1) AS last_message,
  (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_kind='seller' AND m.read_at IS NULL AND m.created_at>datetime('now','-24 hours')) AS unread_count
  FROM conversations c JOIN stores s ON s.id=c.store_id WHERE c.customer_user_id=? AND c.last_message_at>datetime('now','-24 hours') ORDER BY c.last_message_at DESC LIMIT 100`).bind(user.id).all();
 return json({conversations:rows.results});
}
