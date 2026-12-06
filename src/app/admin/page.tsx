"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type UserRow = { id: string; email: string; full_name: string; role: string; is_active: number; created_at: string };
type StoreRow = { id: string; name: string; slug: string; status: string; currency: string; owner_email: string | null; product_count: number; order_count: number };
type Dashboard = { owner: { email: string; role: string }; metrics: { users: number; stores: number; products: number; orders: number }; users: UserRow[]; stores: StoreRow[] };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "same-origin", headers: { "Content-Type": "application/json", ...init?.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Une erreur est survenue.");
  return data as T;
}

export default function AdminPage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState("");
  async function refresh() {
    try { setData(await request<Dashboard>("/api/admin")); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "Accès impossible."); }
  }
  useEffect(() => { void refresh(); }, []);
  async function updateUser(user: UserRow, patch: { role?: string; isActive?: boolean }) {
    setBusy(user.id); setError("");
    try { await request("/api/admin", { method: "PATCH", body: JSON.stringify({ userId: user.id, ...patch }) }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Modification impossible."); }
    finally { setBusy(""); }
  }
  const visibleUsers = (data?.users || []).filter(u => (u.email + " " + u.full_name).toLowerCase().includes(filter.toLowerCase()));
  return <main style={{ minHeight: "100vh", padding: "clamp(18px,4vw,48px)", background: "#f5f6f8", color: "#18202b" }}>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 28 }}>
      <div><p style={{ color: "#5965d8", fontWeight: 800, letterSpacing: 2, fontSize: 12 }}>MYTECK SHOP · CONTRÔLE TOTAL</p><h1 style={{ fontSize: "clamp(28px,5vw,42px)", margin: 0 }}>Administration propriétaire</h1><p style={{ color: "#667085" }}>Connecté en tant que {data?.owner.email || "vérification…"}</p></div>
      <Link href="/" style={{ padding: "12px 18px", background: "#202b45", color: "white", borderRadius: 12, textDecoration: "none" }}>← Retour à la boutique</Link>
    </header>
    {error && <p role="alert" style={{ padding: 14, background: "#fee4e2", color: "#912018", borderRadius: 12 }}>{error}</p>}
    {!data && !error && <p>Chargement des données sécurisées…</p>}
    {data && <>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 14, marginBottom: 30 }}>
        {Object.entries(data.metrics).map(([key, value]) => <article key={key} style={{ padding: 20, background: "white", borderRadius: 18, boxShadow: "0 4px 18px #18202b0b" }}><small style={{ color: "#667085", textTransform: "uppercase" }}>{({ users: "Comptes", stores: "Boutiques", products: "Articles", orders: "Commandes" } as Record<string,string>)[key]}</small><strong style={{ display: "block", fontSize: 32 }}>{value}</strong></article>)}
      </section>
      <section style={{ background: "white", borderRadius: 18, padding: 20, marginBottom: 24, overflowX: "auto" }}>
        <h2>Comptes utilisateurs</h2><input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Rechercher un compte…" style={{ width: "100%", maxWidth: 420, padding: 12, border: "1px solid #d0d5dd", borderRadius: 10, marginBottom: 16 }} />
        <table style={{ width: "100%", minWidth: 680, borderCollapse: "collapse", textAlign: "left" }}><thead><tr>{["Utilisateur","Rôle global","Statut","Actions"].map(h=><th key={h} style={{ padding: 10, borderBottom: "1px solid #eaecf0" }}>{h}</th>)}</tr></thead><tbody>
          {visibleUsers.map(u=><tr key={u.id}><td style={{ padding: 10, borderBottom: "1px solid #f0f1f3" }}><strong>{u.full_name}</strong><br/><small>{u.email}</small></td><td style={{ padding: 10 }}>{u.role}</td><td style={{ padding: 10 }}>{u.is_active ? "Actif" : "Désactivé"}</td><td style={{ padding: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
            {u.role !== "admin" ? <button disabled={busy===u.id} onClick={()=>updateUser(u,{role:"admin"})}>Promouvoir admin</button> : <button disabled={busy===u.id || u.email===data.owner.email} onClick={()=>updateUser(u,{role:"customer"})}>Retirer admin</button>}
            {u.is_active ? <button disabled={busy===u.id || u.email===data.owner.email} onClick={()=>updateUser(u,{isActive:false})}>Désactiver</button> : <button disabled={busy===u.id} onClick={()=>updateUser(u,{isActive:true})}>Réactiver</button>}
          </td></tr>)}
        </tbody></table>
      </section>
      <section style={{ background: "white", borderRadius: 18, padding: 20, overflowX: "auto" }}>
        <h2>Toutes les boutiques</h2><table style={{ width: "100%", minWidth: 620, borderCollapse: "collapse", textAlign: "left" }}><thead><tr>{["Boutique","Propriétaire","État","Articles","Commandes"].map(h=><th key={h} style={{ padding: 10, borderBottom: "1px solid #eaecf0" }}>{h}</th>)}</tr></thead><tbody>
          {data.stores.map(s=><tr key={s.id}><td style={{ padding: 10, borderBottom: "1px solid #f0f1f3" }}><strong>{s.name}</strong><br/><small>/{s.slug}</small></td><td style={{ padding: 10 }}>{s.owner_email || "—"}</td><td style={{ padding: 10 }}>{s.status}</td><td style={{ padding: 10 }}>{s.product_count}</td><td style={{ padding: 10 }}>{s.order_count}</td></tr>)}
        </tbody></table>
      </section>
    </>}
  </main>;
}
