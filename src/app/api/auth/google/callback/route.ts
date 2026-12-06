import {getCloudflareContext} from "@opennextjs/cloudflare";
import {digest,getDb,hashPassword,sessionCookie} from "@/lib/shop";
export const dynamic="force-dynamic";
const enc=new TextEncoder();
function decode(value:string){const s=value.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
function jsonPart<T>(value:string):T{return JSON.parse(new TextDecoder().decode(decode(value))) as T}
function cookie(request:Request,name:string){return request.headers.get("cookie")?.match(new RegExp("(?:^|;\\\\s*)"+name+"=([^;]+)"))?.[1]||""}
function redirect(request:Request,status:string,cookies:string[]=[]){const u=new URL("/",request.url);u.searchParams.set("auth",status);u.hash="account";const headers=new Headers({Location:u.toString()});for(const cookie of cookies)headers.append("Set-Cookie",cookie);return new Response(null,{status:303,headers})}
export async function GET(request:Request){
 const url=new URL(request.url),code=url.searchParams.get("code"),state=url.searchParams.get("state"),savedState=cookie(request,"myteck_google_state"),savedNonce=cookie(request,"myteck_google_nonce");
 const clear=["myteck_google_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0","myteck_google_nonce=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"];
 if(!code||!state||!savedState||state!==savedState)return redirect(request,"google-invalid-state",clear);
 try{
  const {env}=getCloudflareContext();const config=env as unknown as {GOOGLE_CLIENT_ID?:string;GOOGLE_CLIENT_SECRET?:string};
  if(!config.GOOGLE_CLIENT_ID||!config.GOOGLE_CLIENT_SECRET)return redirect(request,"google-not-configured",{"Set-Cookie":clear});
  const callback=new URL("/api/auth/google/callback",request.url).toString();
  const tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:config.GOOGLE_CLIENT_ID,client_secret:config.GOOGLE_CLIENT_SECRET,redirect_uri:callback,grant_type:"authorization_code"})});
  if(!tokenResponse.ok)return redirect(request,"google-token-error",{"Set-Cookie":clear});
  const tokens=await tokenResponse.json() as {id_token?:string};if(!tokens.id_token)return redirect(request,"google-token-error",{"Set-Cookie":clear});
  const [head,payload,signature]=tokens.id_token.split(".");const header=jsonPart<{kid:string;alg:string}>(head);const claims=jsonPart<{iss:string;aud:string;exp:number;sub:string;email:string;email_verified:boolean;name?:string;nonce?:string}>(payload);
  if(header.alg!=="RS256"||claims.iss!=="https://accounts.google.com"||claims.aud!==config.GOOGLE_CLIENT_ID||claims.exp<Date.now()/1000||!claims.email_verified||claims.nonce!==savedNonce||!claims.sub||!claims.email)return redirect(request,"google-invalid-token",{"Set-Cookie":clear});
  const keysResponse=await fetch("https://www.googleapis.com/oauth2/v3/certs");if(!keysResponse.ok)return redirect(request,"google-verification-error",{"Set-Cookie":clear});
  const jwks=await keysResponse.json() as {keys:JsonWebKey[]};const jwk=jwks.keys.find(k=>(k as JsonWebKey&{kid?:string}).kid===header.kid);if(!jwk)return redirect(request,"google-verification-error",{"Set-Cookie":clear});
  const publicKey=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
  const valid=await crypto.subtle.verify("RSASSA-PKCS1-v1_5",publicKey,decode(signature),enc.encode(head+"."+payload));if(!valid)return redirect(request,"google-invalid-token",{"Set-Cookie":clear});
  const db=await getDb();let user=await db.prepare("SELECT id,email,full_name,google_sub FROM users WHERE google_sub=? OR email=? LIMIT 1").bind(claims.sub,claims.email.toLowerCase()).first<{id:string;email:string;full_name:string;google_sub:string|null}>();
  if(user?.google_sub&&user.google_sub!==claims.sub)return redirect(request,"google-account-conflict",{"Set-Cookie":clear});
  if(!user){const id=crypto.randomUUID(),credential=await hashPassword(crypto.randomUUID()+crypto.randomUUID());const fullName=claims.name?.trim()||claims.email.split("@")[0];await db.prepare("INSERT INTO users(id,email,password_hash,full_name,google_sub,email_verified_at) VALUES(?,?,?,?,?,datetime('now'))").bind(id,claims.email.toLowerCase(),credential.salt+":"+credential.hash,fullName,claims.sub).run();user={id,email:claims.email.toLowerCase(),full_name:fullName,google_sub:claims.sub};}
  else if(!user.google_sub)await db.prepare("UPDATE users SET google_sub=?,email_verified_at=COALESCE(email_verified_at,datetime('now')) WHERE id=?").bind(claims.sub,user.id).run();
  const session=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");await db.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+30 days'))").bind(crypto.randomUUID(),user.id,await digest(session)).run();
  return redirect(request,"google-success",[sessionCookie(session),...clear]);
 }catch{return redirect(request,"google-error",{"Set-Cookie":clear})}
}
