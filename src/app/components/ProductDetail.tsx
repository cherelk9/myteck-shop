"use client";
import Link from "next/link";
import {useEffect,useMemo,useState} from "react";
import {addToCart} from "@/lib/local-store";
import {playShopSound} from "@/lib/shop-audio";
type Product={id:string;store_id:string;name:string;description:string|null;price_minor:number;compare_at_price_minor:number|null;currency:string;stock_quantity:number;store_name:string;store_slug:string;category_name?:string|null};
type Image={id:string;url:string;alt_text:string|null;sort_order:number};
type Variant={id:string;name:string;options_json:string;price_minor:number|null;stock_quantity:number};
const api=async<T,>(url:string):Promise<T>=>{const r=await fetch(url,{credentials:"same-origin"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Chargement impossible.");return d as T};
const money=(n:number,c="XAF")=>new Intl.NumberFormat("fr-FR",{style:"currency",currency:c,maximumFractionDigits:0}).format(n/100);
const colorMap:Record<string,string>={noir:"#202124",blanc:"#f5f5f2",rouge:"#e34b4b",bleu:"#4779d4",vert:"#3e9a69",jaune:"#edc84a",rose:"#e78eb1",orange:"#ef9348",gris:"#9ca3af",marron:"#8b6044",violet:"#9365c5"};
export default function ProductDetail({productId}:{productId:string}){
 const [product,setProduct]=useState<Product|null>(null),[images,setImages]=useState<Image[]>([]),[variants,setVariants]=useState<Variant[]>([]),[active,setActive]=useState(0),[selectedColor,setSelectedColor]=useState(""),[selectedSize,setSelectedSize]=useState(""),[selectedVariantId,setSelectedVariantId]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(true),[cartNotice,setCartNotice]=useState("");
 useEffect(()=>{api<{product:Product;images:Image[];variants:Variant[]}>(`/api/products/${productId}`).then(d=>{setProduct(d.product);setImages(d.images);setVariants(d.variants);const opts=d.variants.map(v=>{try{return JSON.parse(v.options_json||"{}") as Record<string,string>}catch{return {}}});setSelectedColor(opts.find(o=>o.Couleur)?.Couleur||"");setSelectedSize(opts.find(o=>o.Taille)?.Taille||"");setSelectedVariantId(d.variants[0]?.id||"")}).catch(e=>setError(e.message)).finally(()=>setLoading(false))},[productId]);
 const parsed=useMemo(()=>variants.map(v=>{try{return {variant:v,options:JSON.parse(v.options_json||"{}") as Record<string,string>}}catch{return {variant:v,options:{}}}}),[variants]);
 const colors=Array.from(new Set(parsed.map(x=>x.options.Couleur).filter(Boolean)));
 const sizes=Array.from(new Set(parsed.map(x=>x.options.Taille).filter(Boolean)));
 const chosen=(!colors.length&&!sizes.length?parsed.find(x=>x.variant.id===selectedVariantId):parsed.find(x=>(!colors.length||x.options.Couleur===selectedColor)&&(!sizes.length||x.options.Taille===selectedSize)))?.variant;
 const currentPrice=chosen?.price_minor??product?.price_minor??0;
 const colorHex=(name:string)=>colorMap[name.toLocaleLowerCase("fr")]||"#c7cad2";
 const colorFilter=(name:string)=>{const key=name.toLocaleLowerCase("fr");const filters:Record<string,string>={noir:"brightness(.72) saturate(.7)",blanc:"brightness(1.18) saturate(.55)",rouge:"sepia(.28) saturate(1.7) hue-rotate(320deg)",bleu:"sepia(.22) saturate(1.7) hue-rotate(175deg)",vert:"sepia(.3) saturate(1.7) hue-rotate(75deg)",jaune:"sepia(.32) saturate(1.6) hue-rotate(5deg)",rose:"sepia(.2) saturate(1.6) hue-rotate(285deg)",orange:"sepia(.35) saturate(1.6) hue-rotate(345deg)",gris:"saturate(.35) brightness(.92)",marron:"sepia(.42) saturate(1.25) hue-rotate(340deg)",violet:"sepia(.25) saturate(1.65) hue-rotate(225deg)"};return filters[key]||"none"};
 async function addProduct(){if(!product)return;await addToCart({productId:product.id,storeId:product.store_id,name:product.name,storeName:product.store_name,priceMinor:currentPrice,currency:product.currency,imageUrl:images[0]?.url||null});if(localStorage.getItem("myteck-notification-sound")!=="off")void playShopSound();setCartNotice("Produit ajouté à votre panier. Il est conservé sur cet appareil.");}
 return <main className="product-detail-page">
  <nav className="product-breadcrumb"><Link href="/">Marketplace</Link><span>/</span><span>{product?.category_name||"Produit"}</span></nav>
  <Link href="/" className="detail-back">← Retour au catalogue</Link>
  {error&&<div className="error" role="alert">{error}</div>}
  {loading&&<div className="product-detail-skeleton"><div/><div/></div>}
  {!loading&&product&&<>
   <div className="product-detail-grid">
    <section className="product-gallery">
     <div className="product-hero-image">{images[active]?<><img src={images[active].url} alt={images[active].alt_text||product.name} style={{filter:colorFilter(selectedColor)}}/><span className="gallery-counter">{active+1} / {images.length}</span></>:<div className="detail-no-image">Photo du produit à venir</div>}</div>
     {images.length>1&&<div className="product-thumbnails" aria-label="Galerie du produit">{images.map((im,i)=><button type="button" key={im.id} className={active===i?"selected":""} onClick={()=>setActive(i)} aria-label={`Afficher la photo ${i+1}`}><img src={im.url} alt={im.alt_text||`Photo ${i+1}`}/></button>)}</div>}
     <div className="product-trust-row"><span>✓ Produit présenté par sa boutique</span><span>✓ Stock mis à jour par le vendeur</span></div>
    </section>
    <section className="product-detail-info">
     <p className="detail-store-brand"><img src={`/api/store-logo/${product.store_id}`} alt="" onError={e=>{e.currentTarget.style.display="none"}}/><span>{product.store_name}</span><i>Boutique</i></p>
     <p className="eyebrow">{product.category_name||"SÉLECTION MYTECK"}</p><h1>{product.name}</h1><p className="detail-discovery-note">Une sélection à découvrir, présentée avec soin par votre boutique.</p>
     <div className="detail-price-line"><strong className="detail-price">{money(currentPrice,product.currency)}</strong>{product.compare_at_price_minor&&product.compare_at_price_minor>currentPrice&&<><del>{money(product.compare_at_price_minor,product.currency)}</del><span className="detail-discount">-{Math.round((1-currentPrice/product.compare_at_price_minor)*100)}%</span></>}</div>
     <p className={((chosen?.stock_quantity??product.stock_quantity)>0)?"detail-stock":"detail-stock out"}>{(chosen?.stock_quantity??product.stock_quantity)>0?"● Disponible en stock":"● Indisponible actuellement"}</p>
     <p className="detail-description">{product.description||"Contactez la boutique pour obtenir davantage d’informations sur cet article."}</p>
     {colors.length>0&&<div className="detail-variants"><div className="variant-heading"><b>Couleur</b><span>{selectedColor||"Choisir une couleur"}</span></div><div className="color-swatches">{colors.map(c=><button type="button" key={c} title={c} aria-label={`Couleur ${c}`} aria-pressed={selectedColor===c} className={selectedColor===c?"selected":""} style={{"--swatch":colorHex(c)} as React.CSSProperties} onClick={()=>setSelectedColor(c)}><i/></button>)}</div></div>}
     {sizes.length>0&&<div className="detail-variants"><div className="variant-heading"><b>Taille / format</b><span>{selectedSize||"Choisir"}</span></div><div className="size-options">{sizes.map(s=><button type="button" key={s} className={selectedSize===s?"active":""} onClick={()=>setSelectedSize(s)}>{s}</button>)}</div></div>}
     {variants.length>0&&!colors.length&&!sizes.length&&<div className="detail-variants"><b>Options disponibles</b><div className="variant-pills">{variants.map(v=><button type="button" key={v.id} className={chosen?.id===v.id?"active":""} onClick={()=>setSelectedVariantId(v.id)}>{v.name}</button>)}</div></div>}
     {chosen&&<p className="variant-stock-note">Variante sélectionnée : {chosen.name} · {chosen.stock_quantity} disponible(s)</p>}
     <div className="detail-actions"><button type="button" className="discover" onClick={()=>void addProduct()}>Ajouter au panier <span>＋</span></button><Link className="detail-store-link" href={`/messages?store=${product.store_id}`}>Contacter la boutique <span>↗</span></Link><Link className="detail-store-link" href={`/boutique/${product.store_slug}`}>Voir la boutique →</Link></div>
     {cartNotice&&<p className="notice" role="status">{cartNotice} <Link href="/cart">Voir le panier →</Link></p>}
     <div className="product-detail-meta"><span>Référence : {product.id.slice(0,8).toUpperCase()}</span><span>Vendeur : {product.store_name}</span></div>
     <small className="detail-note">Les commandes et le paiement restent soumis aux options actuellement disponibles sur Myteck Shop.</small>
    </section>
   </div>
   <section className="product-description-panel"><p className="eyebrow">EN SAVOIR PLUS</p><h2>À propos de ce produit</h2><p>{product.description||"Pour toute question concernant les caractéristiques, la disponibilité ou la livraison, contactez directement la boutique."}</p></section>
  </>}
 </main>
}
