import {getCloudflareContext} from "@opennextjs/cloudflare";
import {digest,getDb,hashPassword,sessionCookie} from "@/lib/shop";
export const dynamic="force-dynamic";
const enc=new TextEncoder();
function decode(v:string){const s=v.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))}
function part<T>(v:string):T{return JSON.parse(new TextDecoder().decode(decode(v))) as T}
function cookie(r:Request,n:string){return r.headers.get("cookie")?.match(new RegExp("(?:^|;\\s*)"+n+"=([^;]+)"))?.[1]||""}
function redirect(r:Request,status:string,cookies:string[]=[]){const u=new URL("/login",r.url);u.searchParams.set("auth",status);u.hash="account";const h=new Headers({Location:u.toString()});for(const c of cookies)h.append("Set-Cookie",c);return new Response(null,{status:303,headers:h})}
function pemBytes(value:string){const body=value.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,"");return Uint8Array.from(atob(body),c=>c.charCodeAt(0))}
async function clientSecret(team:string,keyId:string,clientId:string,privatePem:string){
 const b64=(value:string)=>btoa(value).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
 const header=b64(JSON.stringify({alg:"ES256",kid:keyId,typ:"JWT"}));
 const now=Math.floor(Date.now()/1000),payload=b64(JSON.stringify({iss:team,iat:now,exp:now+300,aud:"https://appleid.apple.com",sub:clientId}));
 const key=await crypto.subtle.importKey("pkcs8",pemBytes(privatePem),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
 const input=header+"."+payload,signature=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,enc.encode(input));
 let binary="";new Uint8Array(signature).forEach(b=>binary+=String.fromCharCode(b));
 return input+"."+btoa(binary).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
}
export async function POST(request:Request){
 const clear=["myteck_apple_state=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0","myteck_apple_nonce=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0"];
 try{
  const form=await request.formData(),code=String(form.get("code")||""),state=String(form.get("state")||""),stateCookie=cookie(request,"myteck_apple_state"),nonce=cookie(request,"myteck_apple_nonce");
  if(!code||!state||!stateCookie||state!==stateCookie)return redirect(request,"apple-invalid-state",clear);
  const {env}=getCloudflareContext();const c=env as unknown as {APPLE_CLIENT_ID?:string;APPLE_TEAM_ID?:string;APPLE_KEY_ID?:string;APPLE_PRIVATE_KEY?:string};
  if(!c.APPLE_CLIENT_ID||!c.APPLE_TEAM_ID||!c.APPLE_KEY_ID||!c.APPLE_PRIVATE_KEY)return redirect(request,"apple-not-configured",clear);
  const secret=await clientSecret(c.APPLE_TEAM_ID,c.APPLE_KEY_ID,c.APPLE_CLIENT_ID,c.APPLE_PRIVATE_KEY.replace(/\\n/g,"\n"));
  const callback=new URL("/api/auth/apple/callback",request.url).toString();
  const exchange=await fetch("https://appleid.apple.com/auth/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:c.APPLE_CLIENT_ID,client_secret:secret,code,grant_type:"authorization_code",redirect_uri:callback})});
  if(!exchange.ok)return redirect(request,"apple-token-error",clear);
  const tokens=await exchange.json() as {id_token?:string};if(!tokens.id_token)return redirect(request,"apple-token-error",clear);
  const [h,p,sig]=tokens.id_token.split("."),header=part<{kid:string;alg:string}>(h),claims=part<{iss:string;aud:string;exp:number;sub:string;email?:string;email_verified?:boolean|string;nonce?:string}>(p);
  if(header.alg!=="ES256"||claims.iss!=="https://appleid.apple.com"||claims.aud!==c.APPLE_CLIENT_ID||claims.exp<Date.now()/1000||claims.nonce!==nonce||!claims.sub||!claims.email||!(claims.email_verified===true||claims.email_verified==="true"))return redirect(request,"apple-invalid-token",clear);
  const jwksResponse=await fetch("https://appleid.apple.com/auth/keys");if(!jwksResponse.ok)return redirect(request,"apple-verification-error",clear);
  const jwks=await jwksResponse.json() as {keys:JsonWebKey[]};const jwk=jwks.keys.find(k=>(k as JsonWebKey&{kid?:string}).kid===header.kid);if(!jwk)return redirect(request,"apple-verification-error",clear);
  const publicKey=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},publicKey,decode(sig),enc.encode(h+"."+p)))return redirect(request,"apple-invalid-token",clear);
  let displayName=claims.email.split("@")[0];const userRaw=form.get("user");if(typeof userRaw==="string"){try{const info=JSON.parse(userRaw) as {name?:{firstName?:string;lastName?:string}};displayName=[info.name?.firstName,info.name?.lastName].filter(Boolean).join(" ")||displayName}catch{}}
  const db=await getDb();let user=await db.prepare("SELECT id,email,full_name,apple_sub FROM users WHERE apple_sub=? OR email=? LIMIT 1").bind(claims.sub,claims.email.toLowerCase()).first<{id:string;email:string;full_name:string;apple_sub:string|null}>();
  if(user?.apple_sub&&user.apple_sub!==claims.sub)return redirect(request,"apple-account-conflict",clear);
  if(!user){const id=crypto.randomUUID(),credential=await hashPassword(crypto.randomUUID()+crypto.randomUUID());await db.prepare("INSERT INTO users(id,email,password_hash,full_name,apple_sub,email_verified_at) VALUES(?,?,?,?,?,datetime('now'))").bind(id,claims.email.toLowerCase(),credential.salt+":"+credential.hash,displayName,claims.sub).run();user={id,email:claims.email.toLowerCase(),full_name:displayName,apple_sub:claims.sub}}
  else if(!user.apple_sub)await db.prepare("UPDATE users SET apple_sub=?,email_verified_at=COALESCE(email_verified_at,datetime('now')) WHERE id=?").bind(claims.sub,user.id).run();
  const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");await db.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,datetime('now','+30 days'))").bind(crypto.randomUUID(),user.id,await digest(token)).run();
  return redirect(request,"apple-success",[sessionCookie(token),...clear]);
 }catch{return redirect(request,"apple-error",clear)}
}
