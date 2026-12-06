export const dynamic="force-dynamic";
export async function GET(request:Request){
 const u=new URL("/",request.url);u.searchParams.set("auth","apple-not-configured");u.hash="account";
 return Response.redirect(u,303);
}
