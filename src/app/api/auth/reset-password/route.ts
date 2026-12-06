import {digest,getDb,hashPassword,json} from "@/lib/shop";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 try{
  const body=await request.json() as {token?:string;password?:string};
  if(!body.token||!body.password||body.password.length<10)return json({error:"Le nouveau mot de passe doit contenir au moins 10 caractères."},400);
  const db=await getDb();const tokenHash=await digest(body.token);
  const record=await db.prepare("SELECT id,user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>datetime('now')").bind(tokenHash).first<{id:string;user_id:string}>();
  if(!record)return json({error:"Ce lien est invalide ou expiré. Demandez un nouveau lien."},400);
  const credential=await hashPassword(body.password);
  await db.batch([
   db.prepare("UPDATE users SET password_hash=?,updated_at=datetime('now') WHERE id=?").bind(credential.salt+":"+credential.hash,record.user_id),
   db.prepare("UPDATE password_reset_tokens SET used_at=datetime('now') WHERE id=?").bind(record.id),
   db.prepare("DELETE FROM sessions WHERE user_id=?").bind(record.user_id),
   db.prepare("UPDATE password_reset_tokens SET used_at=datetime('now') WHERE user_id=? AND used_at IS NULL").bind(record.user_id)
  ]);
  return json({updated:true});
 }catch{return json({error:"Impossible de modifier le mot de passe. Réessayez."},500)}
}
