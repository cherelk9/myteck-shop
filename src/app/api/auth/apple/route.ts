import {getCloudflareContext} from "@opennextjs/cloudflare";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const {env}=getCloudflareContext();const c=env as unknown as {APPLE_CLIENT_ID?:string};
 if(!c.APPLE_CLIENT_ID){const u=new URL("/login",request.url);u.searchParams.set("auth","apple-not-configured");u.hash="account";return Response.redirect(u,303);}
 const state=crypto.randomUUID(),nonce=crypto.randomUUID(),callback=new URL("/api/auth/apple/callback",request.url).toString();
 const url=new URL("https://appleid.apple.com/auth/authorize");url.searchParams.set("client_id",c.APPLE_CLIENT_ID);url.searchParams.set("redirect_uri",callback);url.searchParams.set("response_type","code id_token");url.searchParams.set("response_mode","form_post");url.searchParams.set("scope","name email");url.searchParams.set("state",state);url.searchParams.set("nonce",nonce);
 const headers=new Headers({Location:url.toString()});headers.append("Set-Cookie","myteck_apple_state="+state+"; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600");headers.append("Set-Cookie","myteck_apple_nonce="+nonce+"; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600");
 return new Response(null,{status:302,headers});
}
