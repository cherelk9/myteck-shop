import {getCloudflareContext} from "@opennextjs/cloudflare";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const {env}=getCloudflareContext();const config=env as unknown as {GOOGLE_CLIENT_ID?:string};
 if(!config.GOOGLE_CLIENT_ID){const u=new URL("/login",request.url);u.searchParams.set("auth","google-not-configured");u.hash="account";return Response.redirect(u,303);}
 const state=crypto.randomUUID(),nonce=crypto.randomUUID();
 const callback=new URL("/api/auth/google/callback",request.url).toString();
 const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
 url.searchParams.set("client_id",config.GOOGLE_CLIENT_ID);url.searchParams.set("redirect_uri",callback);url.searchParams.set("response_type","code");url.searchParams.set("scope","openid email profile");url.searchParams.set("state",state);url.searchParams.set("nonce",nonce);url.searchParams.set("prompt","select_account");
 const headers=new Headers({Location:url.toString()});headers.append("Set-Cookie",`myteck_google_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);headers.append("Set-Cookie",`myteck_google_nonce=${nonce}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);return new Response(null,{status:302,headers});
}
