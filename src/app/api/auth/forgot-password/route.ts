import {getCloudflareContext} from "@opennextjs/cloudflare";
import {digest,getDb,json} from "@/lib/shop";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 try{
  const body=await request.json() as {email?:string};const email=body.email?.trim().toLowerCase();
  if(!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"Adresse e-mail invalide."},400);
  const {env}=getCloudflareContext();const config=env as unknown as {RESEND_API_KEY?:string;EMAIL_FROM?:string};
  if(!config.RESEND_API_KEY||!config.EMAIL_FROM)return json({error:"L’envoi sécurisé des e-mails n’est pas encore configuré. Contactez l’administrateur."},503);
  const db=await getDb();const user=await db.prepare("SELECT id,email,full_name FROM users WHERE email=? AND is_active=1").bind(email).first<{id:string;email:string;full_name:string}>();
  if(!user)return json({sent:true});
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
  const tokenHash=await digest(token);
  await db.prepare("INSERT INTO password_reset_tokens(id,user_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+30 minutes'))").bind(crypto.randomUUID(),user.id,tokenHash).run();
  const url=new URL("/reset-password",request.url);url.searchParams.set("token",token);
  const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+config.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:config.EMAIL_FROM,to:[user.email],subject:"Réinitialisation de votre mot de passe Myteck Shop",html:"<div style=\"font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:32px;color:#202238\"><h1>Réinitialisez votre mot de passe</h1><p>Bonjour "+user.full_name.replace(/[<>&"]/g,"")+",</p><p>Vous avez demandé à modifier le mot de passe de votre compte Myteck Shop.</p><p><a href=\""+url.toString()+"\" style=\"display:inline-block;padding:14px 22px;background:#5965e8;color:white;text-decoration:none;border-radius:12px\">Choisir un nouveau mot de passe</a></p><p>Ce lien expire dans 30 minutes. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.</p></div>"})});
  if(!response.ok){await db.prepare("DELETE FROM password_reset_tokens WHERE token_hash=?").bind(tokenHash).run();return json({error:"Impossible d’envoyer l’e-mail pour le moment. Réessayez plus tard."},502);}
  return json({sent:true});
 }catch{return json({error:"Demande indisponible. Réessayez."},500)}
}
