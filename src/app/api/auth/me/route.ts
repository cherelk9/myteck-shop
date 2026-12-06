import { currentUser, json } from "@/lib/shop";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await currentUser(request);
  return user ? json({ user }) : json({ user: null }, 401);
}
