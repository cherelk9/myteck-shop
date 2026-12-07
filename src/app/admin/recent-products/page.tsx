"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";

type Product={id:string;name:string;store_name:string;category_name?:string|null;price_minor:number;currency:string;stock_quantity:number;status:string;image_url:string|null};
const api=async<T,>(url:string):Promise<T>=>{const r=await fetch(url,{credentials:"same-origin",headers:{"Content-Type":"application/json"}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Chargement impossible.");return d as T};
const money=(n:number,c="XAF")=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:c,maximumFractionDigits:0}).format(n/100);
const normalize=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("fr");
const statusLabel=(status:string)=>({active:"En ligne",published:"En ligne",draft:"Brouillon",inactive:"Inactif",archived:"Archivé"}[status.toLowerCase()]||status);
export default function RecentProductsPage(){
 const [products,setProducts]=useState<Product[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const [query,setQuery]=useState(""),[category,setCategory]=useState("Toutes"),[sort,setSort]=useState("recent"),[availability,setAvailability]=useState("all");
 const load=()=>{setLoading(true);setError("");api<{products:Product[]}>("/api/admin/products").then(d=>setProducts(d.products||[])).catch(e=>setError(e instanceof Error?e.message:"Chargement impossible.")).finally(()=>setLoading(false));};
 useEffect(()=>{load();},[]);
 const categories=useMemo(()=>["Toutes",...Array.from(new Set(products.map(p=>p.category_name?.trim()).filter((v):v is string=>!!v))).sort((a,b)=>a.localeCompare(b,"fr"))],[products]);
 const filtered=useMemo(()=>{
  const q=normalize(query.trim());
  const result=products.filter(p=>{
   const matchesQuery=!q||normalize([p.name,p.store_name,p.category_name||""].join(" ")).includes(q);
   const matchesCategory=category==="Toutes"||p.category_name===category;
   const matchesAvailability=availability==="all"||(availability==="available"?p.stock_quantity>0:p.stock_quantity<=0);
   return matchesQuery&&matchesCategory&&matchesAvailability;
  });
  if(sort==="price-low")result.sort((a,b)=>a.price_minor-b.price_minor);
  if(sort==="price-high")result.sort((a,b)=>b.price_minor-a.price_minor);
  if(sort==="stock")result.sort((a,b)=>b.stock_quantity-a.stock_quantity);
  return result;
 },[products,query,category,availability,sort]);
 const available=products.filter(p=>p.stock_quantity>0).length;
 const storeCount=new Set(products.map(p=>p.store_name)).size;
 return <main className="pro-admin recent-catalogue">
  <aside className="pro-admin-side">
   <Link href="/admin" className="pro-admin-brand">myteck<span>shop</span><small>CONTROL CENTER</small></Link>
   <p>PLATEFORME</p>
   <Link href="/admin" className="pro-admin-side-link">Vue d’ensemble</Link>
   <Link href="/admin/recent-products" className="pro-admin-side-link active">Derniers produits</Link>
   <Link href="/admin" className="pro-admin-side-link">Catalogue complet</Link>
   <div className="pro-admin-side-bottom"><Link href="/admin">← Retour au dashboard</Link><Link href="/">Marketplace ↗</Link></div>
  </aside>
  <section className="pro-admin-main recent-catalogue-main">
   <div className="recent-catalogue-topline"><span><i/> CATALOGUE EN DIRECT</span><Link href="/">Voir la marketplace <b>↗</b></Link></div>
   <header className="recent-catalogue-hero">
    <div className="recent-catalogue-hero-copy">
     <small>MYTECK SHOP <span>/</span> CATALOGUE RÉCENT</small>
     <h1>Les nouveautés<br/><em>à découvrir.</em></h1>
     <p>Explorez les derniers produits publiés par les boutiques de notre marketplace, réunis au même endroit.</p>
     <div className="recent-catalogue-hero-note"><span>✦</span> De nouvelles trouvailles, chaque jour.</div>
    </div>
    <div className="recent-catalogue-hero-art" aria-hidden="true"><div className="catalogue-orbit orbit-one"/><div className="catalogue-orbit orbit-two"/><div className="catalogue-art-card art-back">✧<small>À DÉCOUVRIR</small></div><div className="catalogue-art-card art-front"><span>MS</span><b>Le bon produit.<br/>La bonne boutique.</b><small>MYTECK SHOP</small></div><div className="catalogue-art-spark spark-one">✦</div><div className="catalogue-art-spark spark-two">✧</div></div>
   </header>
   <section className="recent-catalogue-stats" aria-label="Résumé du catalogue">
    <article><span className="catalogue-stat-icon">▦</span><div><small>Produits publiés</small><b>{loading?"—":products.length}</b></div></article>
    <article><span className="catalogue-stat-icon green">✓</span><div><small>En stock</small><b>{loading?"—":available}</b></div></article>
    <article><span className="catalogue-stat-icon violet">⌂</span><div><small>Boutiques présentes</small><b>{loading?"—":storeCount}</b></div></article>
   </section>
   <section className="recent-catalogue-section">
    <div className="recent-catalogue-section-heading"><div><small>SÉLECTION RÉCENTE</small><h2>À découvrir maintenant</h2><p>Parcourez les nouveautés et trouvez votre prochain coup de cœur.</p></div><span className="recent-results-count">{loading?"…":filtered.length+" résultat"+(filtered.length>1?"s":"")}</span></div>
    <div className="recent-catalogue-toolbar">
     <label className="recent-search"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher un produit, une boutique…" aria-label="Rechercher dans le catalogue"/>{query&&<button type="button" onClick={()=>setQuery("")} aria-label="Effacer la recherche">×</button>}</label>
     <label className="recent-sort"><span>Trier par</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Plus récents</option><option value="price-low">Prix croissant</option><option value="price-high">Prix décroissant</option><option value="stock">Stock disponible</option></select></label>
    </div>
    <div className="recent-catalogue-filters" aria-label="Filtres de disponibilité">
     <button className={availability==="all"?"active":""} onClick={()=>setAvailability("all")}>Tous les produits</button>
     <button className={availability==="available"?"active":""} onClick={()=>setAvailability("available")}>En stock</button>
     <button className={availability==="empty"?"active":""} onClick={()=>setAvailability("empty")}>Rupture de stock</button>
    </div>
    {categories.length>1&&<div className="recent-category-row"><span>CATÉGORIES</span><div>{categories.map(cat=><button key={cat} className={category===cat?"active":""} onClick={()=>setCategory(cat)}>{cat}</button>)}</div></div>}
    {error&&<div className="recent-catalogue-error" role="alert"><span>!</span><div><b>Impossible de charger le catalogue</b><p>{error}</p></div><button onClick={load}>Réessayer</button></div>}
    {loading?<div className="recent-products-grid">{Array.from({length:8},(_,i)=><article className="recent-product-skeleton" key={i}><div/><span/><b/><small/></article>)}</div>:filtered.length>0?<div className="recent-products-grid">{filtered.map((p,index)=><Link href={"/product/"+p.id} key={p.id} className="recent-product-card" style={{animationDelay:Math.min(index,8)*35+"ms"}}>
      <div className="recent-product-visual">{p.image_url?<img src={p.image_url} alt={p.name} loading="lazy"/>:<div className="recent-product-placeholder"><span>MS</span><small>MYTECK SHOP</small></div>}<span className={"recent-product-stock "+(p.stock_quantity>0?"in-stock":"out-stock")}>{p.stock_quantity>0?"Disponible":"Épuisé"}</span><span className="recent-product-open" aria-hidden="true">↗</span></div>
      <div className="recent-product-content"><div className="recent-product-category">{p.category_name||"Sélection"}<span>•</span><span>{p.store_name}</span></div><h3>{p.name}</h3><div className="recent-product-bottom"><strong>{money(p.price_minor,p.currency)}</strong><span>{p.stock_quantity>0?p.stock_quantity+" en stock":"Rupture"}</span></div></div>
     </Link>)}</div>:<div className="recent-catalogue-empty"><span>⌕</span><h3>Aucun produit à afficher</h3><p>{query||category!=="Toutes"||availability!=="all"?"Essayez d’ajuster votre recherche ou vos filtres.":"Les nouveaux produits publiés par les boutiques apparaîtront ici."}</p>{(query||category!=="Toutes"||availability!=="all")&&<button onClick={()=>{setQuery("");setCategory("Toutes");setAvailability("all")}}>Effacer les filtres</button>}</div>}
   </section>
   <footer className="recent-catalogue-footer"><span>MYTECK SHOP</span><p>Une marketplace. Des boutiques. De belles découvertes.</p><Link href="/">Explorer toutes les boutiques ↗</Link></footer>
  </section>
 </main>;
}
