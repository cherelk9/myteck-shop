import { currentUser, getDb, json } from "@/lib/shop";
export const dynamic = "force-dynamic";
async function requireAdmin(request: Request) {
 const user=await currentUser(request);
 if(!user)return {response:json({error:"Connexion requise."},401)};
 if(user.role!=="admin"||user.email.toLowerCase()!=="ongouda.lionel.cherel@gmail.com")return {response:json({error:"Accès réservé au compte propriétaire."},403)};
 return {user};
}
export async function GET(request:Request){
 const auth=await requireAdmin(request);if("response" in auth)return auth.response;
 const db=await getDb();
 let demoStore=await db.prepare("SELECT id FROM stores WHERE owner_user_id=? AND slug LIKE 'myteck-shop-demo-%' ORDER BY created_at LIMIT 1").bind(auth.user.id).first<{id:string}>();
 if(!demoStore){
  const id=crypto.randomUUID();
  await db.batch([
   db.prepare("INSERT INTO stores (id,owner_user_id,name,slug,description,contact_email,currency,status) VALUES (?,?,? ,?,?,?,'XAF','active')").bind(id,auth.user.id,"Myteck Shop Démo","myteck-shop-demo-"+id.slice(0,6),"Boutique de démonstration pour tester le catalogue et les commandes.",auth.user.email),
   db.prepare("INSERT INTO store_memberships (id,store_id,user_id,role,status) VALUES (?,?,?,'owner','active')").bind(crypto.randomUUID(),id,auth.user.id),
   db.prepare("INSERT INTO store_subscriptions (id,store_id,plan_id,status) VALUES (?,?,'plan-free','active')").bind(crypto.randomUUID(),id)
  ]);
  demoStore={id};
 }
 const existing=await db.prepare("SELECT COUNT(*) AS total FROM products WHERE store_id=?").bind(demoStore.id).first<{total:number}>();
 if((existing?.total??0)===0){
  const samples=[
   {name:"Smartphone Nova X",description:"Smartphone polyvalent avec grand écran, appareil photo haute résolution et batterie longue durée.",price:125000,stock:8,cat:"cat-electronics",img:"https://images.unsplash.com/photo-1592750475338-74b7b21085ab?auto=format&fit=crop&w=900&q=85"},
   {name:"Casque audio sans fil",description:"Casque Bluetooth confortable pour la musique, les appels et le travail au quotidien.",price:28500,stock:15,cat:"cat-electronics",img:"https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85"},
   {name:"Sneakers Urban",description:"Chaussures au style urbain, légères et adaptées à un usage quotidien.",price:32000,stock:12,cat:"cat-fashion",img:"https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85"},
   {name:"Montre Classic",description:"Montre élégante au design minimaliste, idéale pour compléter une tenue.",price:45000,stock:6,cat:"cat-fashion",img:"https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85"},
   {name:"Enceinte portable",description:"Enceinte compacte pour écouter vos playlists à la maison ou en déplacement.",price:19500,stock:10,cat:"cat-electronics",img:"https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=85"}
  ];
  const statements=[];
  for(const p of samples){
   const id=crypto.randomUUID(),slug=p.name.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+id.slice(0,6);
   statements.push(db.prepare("INSERT INTO products (id,store_id,category_id,name,slug,description,price_minor,currency,stock_quantity,status,item_type) VALUES (?,?,?,?,?,?,?,'XAF',?,'active','product')").bind(id,demoStore.id,p.cat,p.name,slug,p.description,p.price*100,p.stock));
   statements.push(db.prepare("INSERT INTO product_images (id,product_id,object_key,source_url,alt_text,sort_order) VALUES (?,?,?,?,?,0)").bind(crypto.randomUUID(),id,"demo:"+id,p.img,p.name));
  }
  await db.batch(statements);
 }

 const extraSamples:Array<{name:string;description:string;price:number;stock:number;cat:string;img:string;colors?:string[];sizes?:string[]}>= [
  {name:"Chemise en lin",description:"Chemise légère en lin, coupe décontractée et finitions soignées. Disponible en plusieurs tailles et coloris.",price:18500,stock:18,cat:"cat-fashion",img:"https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85",colors:["Blanc","Beige","Bleu"],sizes:["S","M","L","XL"]},
  {name:"Sac à dos urbain",description:"Sac à dos polyvalent avec compartiment ordinateur et rangements pratiques.",price:24500,stock:10,cat:"cat-fashion",img:"https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",colors:["Noir","Gris","Vert"]},
  {name:"Riz parfumé 5 kg",description:"Riz parfumé soigneusement conditionné pour les repas du quotidien.",price:6500,stock:35,cat:"cat-food",img:"https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=85"},
  {name:"Coffret soin visage",description:"Coffret de soins visage pour une routine quotidienne simple et agréable.",price:22000,stock:14,cat:"cat-beauty",img:"https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85"},
  {name:"Lampe de table design",description:"Lampe décorative pour apporter une lumière douce à votre espace.",price:27500,stock:9,cat:"cat-home",img:"https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=85",colors:["Noir","Blanc","Doré"]},
  {name:"Mixeur compact",description:"Mixeur compact et pratique pour les préparations culinaires quotidiennes.",price:39500,stock:7,cat:"cat-appliances",img:"https://images.unsplash.com/photo-1570222094114-d054a817e56b?auto=format&fit=crop&w=900&q=85"},
  {name:"Livre : mieux s'organiser",description:"Un guide pratique pour structurer ses journées et développer de bonnes habitudes.",price:9500,stock:20,cat:"cat-documents",img:"https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=900&q=85"},
  {name:"Tablette éducative",description:"Tablette polyvalente pour apprendre, lire et consulter des contenus numériques.",price:89000,stock:5,cat:"cat-electronics",img:"https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=900&q=85",colors:["Noir","Argent"],sizes:["64 Go","128 Go"]},
  {name:"Fauteuil contemporain",description:"Assise confortable au style contemporain pour le salon ou le bureau.",price:78000,stock:4,cat:"cat-home",img:"https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=85",colors:["Beige","Gris","Vert"]},
  {name:"Baskets Street",description:"Baskets confortables au style streetwear, pensées pour le quotidien.",price:36500,stock:16,cat:"cat-fashion",img:"https://images.unsplash.com/photo-1495555961986-6d4c1ecb7be3?auto=format&fit=crop&w=900&q=85",colors:["Blanc","Noir","Rouge"],sizes:["39","40","41","42","43","44"]}
 ];
 const plan=await db.prepare("SELECT sp.product_limit FROM store_subscriptions ss JOIN subscription_plans sp ON sp.id=ss.plan_id WHERE ss.store_id=? AND ss.status IN ('active','trialing') ORDER BY ss.created_at DESC LIMIT 1").bind(demoStore.id).first<{product_limit:number}>();
 const countNow=await db.prepare("SELECT COUNT(*) AS total FROM products WHERE store_id=? AND item_type='product'").bind(demoStore.id).first<{total:number}>();
 let slots=Math.max(0,(plan?.product_limit??20)-(countNow?.total??0));
 for(const p of extraSamples){
  if(slots<=0)break;
  const found=await db.prepare("SELECT id FROM products WHERE store_id=? AND name=?").bind(demoStore.id,p.name).first<{id:string}>();
  if(found)continue;
  const id=crypto.randomUUID(),slug=p.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+id.slice(0,6);
  const statements=[
   db.prepare("INSERT INTO products(id,store_id,category_id,name,slug,description,price_minor,currency,stock_quantity,status,item_type) VALUES(?,?,?,?,?,?,?,'XAF',?,'active','product')").bind(id,demoStore.id,p.cat,p.name,slug,p.description,p.price*100,p.stock),
   db.prepare("INSERT INTO product_images(id,product_id,object_key,source_url,alt_text,sort_order) VALUES(?,?,?,?,?,0)").bind(crypto.randomUUID(),id,"demo:"+id,p.img,p.name)
  ];
  const colors=p.colors||[],sizes=p.sizes||[];
  if(colors.length||sizes.length){
   const cs=colors.length?colors:[""],ss=sizes.length?sizes:[""];
   for(const color of cs)for(const size of ss){const options={...(color?{Couleur:color}:{}),...(size?{Taille:size}:{})};const variantName=[color,size].filter(Boolean).join(" / ");statements.push(db.prepare("INSERT INTO product_variants(id,product_id,name,options_json,stock_quantity) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),id,variantName,JSON.stringify(options),1));}
  }
  await db.batch(statements);slots--;
 }

 const rows=await db.prepare(`SELECT p.id,p.store_id,p.name,p.description,p.price_minor,p.currency,p.stock_quantity,p.status,p.item_type,s.name AS store_name,c.name AS category_name,(SELECT source_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url FROM products p JOIN stores s ON s.id=p.store_id LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.created_at DESC LIMIT 250`).all();
 return json({products:rows.results});
}
export async function POST(request:Request){
 const auth=await requireAdmin(request);if("response" in auth)return auth.response;
 const body=await request.json() as {storeId?:string;name?:string;description?:string;price?:number;stock?:number;imageUrl?:string;categoryId?:string};
 const name=body.name?.trim(),price=Number(body.price),stock=Math.floor(Number(body.stock??0)),imageUrl=body.imageUrl?.trim()||"";
 if(!body.storeId||!name||name.length>140||!Number.isFinite(price)||price<0||price>100000000000||!Number.isInteger(stock)||stock<0)return json({error:"Vérifiez la boutique, le titre, le prix et le stock."},400);
 if(imageUrl){try{const url=new URL(imageUrl);if(!["http:","https:"].includes(url.protocol))throw new Error();}catch{return json({error:"L’image doit être une URL HTTP ou HTTPS valide."},400);}}
 const db=await getDb(),store=await db.prepare("SELECT id FROM stores WHERE id=? AND status='active'").bind(body.storeId).first();
 if(!store)return json({error:"Boutique introuvable ou inactive."},404);
 const plan=await db.prepare("SELECT sp.product_limit FROM store_subscriptions ss JOIN subscription_plans sp ON sp.id=ss.plan_id WHERE ss.store_id=? AND ss.status IN ('active','trialing') ORDER BY ss.created_at DESC LIMIT 1").bind(body.storeId).first<{product_limit:number}>();
 if(!plan)return json({error:"Aucun forfait actif pour cette boutique."},403);
 const count=await db.prepare("SELECT COUNT(*) AS total FROM products WHERE store_id=? AND item_type='product'").bind(body.storeId).first<{total:number}>();
 if((count?.total??0)>=plan.product_limit)return json({error:`La limite gratuite de ${plan.product_limit} produits est atteinte.`},403);
 if(body.categoryId){const cat=await db.prepare("SELECT id FROM categories WHERE id=? AND (store_id IS NULL OR store_id=?) AND is_active=1").bind(body.categoryId,body.storeId).first();if(!cat)return json({error:"Catégorie invalide."},400);}
 const id=crypto.randomUUID(),slugBase=name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"article",slug=slugBase+"-"+id.slice(0,8);
 const statements=[db.prepare("INSERT INTO products (id,store_id,category_id,name,slug,description,price_minor,currency,stock_quantity,status,item_type) VALUES (?,?,?,?,?,?,?,?,?,'active','product')").bind(id,body.storeId,body.categoryId||null,name,slug,body.description?.trim().slice(0,2000)||null,Math.round(price*100),"XAF",stock)];
 if(imageUrl)statements.push(db.prepare("INSERT INTO product_images (id,product_id,object_key,source_url,alt_text,sort_order) VALUES (?,?,?,?,?,0)").bind(crypto.randomUUID(),id,"external:"+id,imageUrl,name));
 await db.batch(statements);
 return json({product:{id,store_id:body.storeId,name,description:body.description||"",price_minor:Math.round(price*100),currency:"XAF",stock_quantity:stock,status:"active",image_url:imageUrl}},201);
}