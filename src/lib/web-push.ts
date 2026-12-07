import { buildPushPayload, type PushSubscription, type VapidKeys } from "@block65/webcrypto-web-push";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/lib/shop";

type PushEnv = { VAPID_PUBLIC_KEY?: string; VAPID_PRIVATE_KEY?: string; VAPID_SUBJECT?: string };
export async function publicVapidKey() {
  const { env } = getCloudflareContext();
  const config = env as unknown as PushEnv;
  return config.VAPID_PUBLIC_KEY && config.VAPID_PRIVATE_KEY && config.VAPID_SUBJECT ? config.VAPID_PUBLIC_KEY : "";
}
export async function sendNewProductPush(input: { productId:string; name:string; priceMinor:number; currency:string; storeName:string; imageUrl?:string|null }) {
  const { env } = getCloudflareContext();
  const config = env as unknown as PushEnv;
  if (!config.VAPID_PUBLIC_KEY || !config.VAPID_PRIVATE_KEY || !config.VAPID_SUBJECT) return { sent:0, skipped:true };
  const db = await getDb();
  const rows = await db.prepare("SELECT DISTINCT ps.id,ps.endpoint,ps.subscription_json FROM push_subscriptions ps JOIN sessions s ON s.user_id=ps.user_id AND s.expires_at > datetime('now') JOIN users u ON u.id=ps.user_id AND u.is_active=1").all<{id:string;endpoint:string;subscription_json:string}>();
  const vapid: VapidKeys = { subject:config.VAPID_SUBJECT, publicKey:config.VAPID_PUBLIC_KEY, privateKey:config.VAPID_PRIVATE_KEY };
  const payloadData = JSON.stringify({
    title:input.name,
    body:input.storeName+" · "+new Intl.NumberFormat("fr-FR",{style:"currency",currency:input.currency,maximumFractionDigits:0}).format(input.priceMinor/100),
    productName:input.name,
    priceMinor:input.priceMinor,
    currency:input.currency,
    storeName:input.storeName,
    image:input.imageUrl || "/myteck-logo.jpg",
    url:"/product/"+encodeURIComponent(input.productId)
  });
  let sent=0;
  await Promise.all(rows.results.map(async row=>{
    try {
      const subscription=JSON.parse(row.subscription_json) as PushSubscription;
      const payload=await buildPushPayload({data:payloadData,options:{ttl:86400,urgency:"normal"}},subscription,vapid);
      const response=await fetch(row.endpoint,payload);
      if(response.status===404||response.status===410) await db.prepare("DELETE FROM push_subscriptions WHERE id=?").bind(row.id).run();
      else if(response.ok) sent++;
    } catch { /* One stale device must not block the other subscribers or product creation. */ }
  }));
  return {sent,skipped:false};
}
