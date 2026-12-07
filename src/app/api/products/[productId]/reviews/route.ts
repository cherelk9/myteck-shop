import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic="force-dynamic";
type Ctx={params:Promise<{productId:string}>};
export async function GET(request:Request,ctx:Ctx){
 const {productId}=await ctx.params;const db=await getDb();const user=await currentUser(request);
 const rows=await db.prepare(`SELECT r.id,r.rating,r.title,r.body,r.created_at,u.full_name AS reviewer_name
 FROM product_reviews r JOIN users u ON u.id=r.user_id WHERE r.product_id=? ORDER BY r.created_at DESC LIMIT 50`).bind(productId).all();
 const summary=await db.prepare("SELECT COUNT(*) AS count,COALESCE(AVG(rating),0) AS average FROM product_reviews WHERE product_id=?").bind(productId).first<{count:number;average:number}>();
 const eligibleOrders=user?await db.prepare("SELECT DISTINCT o.id,o.order_number FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.user_id=? AND o.status=? AND oi.product_id=? ORDER BY o.created_at DESC").bind(user.id,"delivered",productId).all():{results:[]};
 return json({reviews:rows.results,summary,eligibleOrders:eligibleOrders.results});
}
export async function POST(request:Request,ctx:Ctx){
 const user=await currentUser(request);if(!user)return json({error:"Connectez-vous pour déposer un avis."},401);
 const {productId}=await ctx.params;const body=await request.json() as {orderId?:string;rating?:number;title?:string;body?:string};
 if(!body.orderId||!Number.isInteger(body.rating)||Number(body.rating)<1||Number(body.rating)>5)return json({error:"Sélectionnez une commande et une note entre 1 et 5."},400);
 const db=await getDb();
 const purchased=await db.prepare(`SELECT o.id FROM orders o JOIN order_items oi ON oi.order_id=o.id
 WHERE o.id=? AND o.user_id=? AND oi.product_id=? AND o.status='delivered' LIMIT 1`).bind(body.orderId,user.id,productId).first();
 if(!purchased)return json({error:"Un avis est possible uniquement après livraison vérifiée de ce produit."},403);
 try{await db.prepare("INSERT INTO product_reviews(id,product_id,user_id,order_id,rating,title,body) VALUES(?,?,?,?,?,?,?)")
 .bind(crypto.randomUUID(),productId,user.id,body.orderId,body.rating,body.title?.trim().slice(0,100)||null,body.body?.trim().slice(0,1500)||null).run();}
 catch{return json({error:"Vous avez déjà évalué ce produit pour cette commande."},409);}
 return json({saved:true},201);
}
