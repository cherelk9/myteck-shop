import Link from "next/link";

export default function HomePage() {
  return (
    <main className="shell">
      <nav className="nav">
        <Link className="brand" href="/" aria-label="Myteck Shop accueil">myteck<span>shop</span></Link>
        <span className="nav-note">Le commerce, en toute simplicité.</span>
        <button className="cart" type="button" aria-label="Panier">Panier <span>0</span></button>
      </nav>
      <section className="hero">
        <p className="eyebrow">BIENVENUE CHEZ MYTECK</p>
        <h1>Tout ce que vous aimez.<br /><em>Au même endroit.</em></h1>
        <p className="intro">Une sélection pensée pour votre quotidien. Découvrez bientôt une nouvelle façon de faire vos achats.</p>
        <a className="discover" href="#univers">Découvrir la boutique <span aria-hidden="true">↗</span></a>
      </section>
      <section className="univers" id="univers">
        <div><p className="eyebrow">LA BOUTIQUE</p><h2>Vos univers, réunis.</h2></div>
        <p className="coming">La boutique se prépare avec soin.<br />Les premiers produits arrivent bientôt.</p>
      </section>
      <footer>© {new Date().getFullYear()} Myteck Shop <span>Conçu pour tous vos écrans.</span></footer>
    </main>
  );
}