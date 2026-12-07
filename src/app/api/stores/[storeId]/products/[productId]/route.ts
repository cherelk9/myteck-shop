import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{storeId:string;productId:string}>};
export async function DELETE(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connexion requise."},401);
 const {storeId,productId}=await ctx.params;const db=await getDb();
 const member=await db.prepare("SELECT role FROM store_memberships WHERE store_id=? AND user_id=? AND status='active' AND role IN ('owner','admin','manager')").bind(storeId,user.id).first<{role:string}>();
 if(!member)return json({error:"Accès refusé."},403);
 const product=await db.prepare("SELECT id,name FROM products WHERE id=? AND store_id=?").bind(productId,storeId).first<{id:string;name:string}>();
 if(!product)return json({error:"Produit introuvable."},404);
 await db.prepare("UPDATE products SET status='archived',updated_at=datetime('now') WHERE id=? AND store_id=?").bind(productId,storeId).run();
 return json({deleted:true,productId});
}
