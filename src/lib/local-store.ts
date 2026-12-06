"use client";

const DB_NAME = "myteck-shop-local";
const STORE = "records";
const FALLBACK_PREFIX = "myteck-shop:";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

export async function localGet<T>(key: string, fallback: T): Promise<T> {
  const db = await openDb();
  if (!db) {
    try { const raw = localStorage.getItem(FALLBACK_PREFIX + key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(key);
    request.onsuccess = () => resolve((request.result as T | undefined) ?? fallback);
    request.onerror = () => resolve(fallback);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function localSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  if (!db) {
    try { localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value)); } catch { /* storage may be full */ }
  } else {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); resolve(); };
    });
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("myteck-local-change", { detail: { key } }));
}

export function subscribeLocal(listener: (key: string) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => listener((event as CustomEvent<{key:string}>).detail?.key || "");
  const storageHandler = () => listener("");
  window.addEventListener("myteck-local-change", handler);
  window.addEventListener("storage", storageHandler);
  return () => { window.removeEventListener("myteck-local-change", handler); window.removeEventListener("storage", storageHandler); };
}

export type CartLine = {
  productId: string; storeId: string; name: string; storeName: string;
  priceMinor: number; currency: string; imageUrl?: string | null; quantity: number;
};

export async function getCart(): Promise<CartLine[]> { return localGet<CartLine[]>("cart", []); }
export async function saveCart(lines: CartLine[]): Promise<void> { return localSet("cart", lines); }
export async function addToCart(line: Omit<CartLine, "quantity">, quantity = 1): Promise<CartLine[]> {
  const cart = await getCart();
  const existing = cart.find(x => x.productId === line.productId && x.storeId === line.storeId);
  const next = existing
    ? cart.map(x => x === existing ? { ...x, quantity: Math.min(99, x.quantity + quantity) } : x)
    : [...cart, { ...line, quantity: Math.max(1, Math.min(99, quantity)) }];
  await saveCart(next);
  return next;
}
