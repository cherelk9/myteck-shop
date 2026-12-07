import { json } from "@/lib/shop";
import { publicVapidKey } from "@/lib/web-push";
export const dynamic="force-dynamic";
export async function GET(){ const key=await publicVapidKey(); return json({publicKey:key,enabled:Boolean(key)}); }
