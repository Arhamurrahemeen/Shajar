import { timingSafeEqual } from "node:crypto";
import { DEMO_PASSWORD, findAccount } from "@/lib/accounts";
import { COOKIE, makeToken } from "@/lib/session";

export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const acc = typeof b?.username === "string" ? findAccount(b.username.trim().toLowerCase()) : undefined;
  const pw = Buffer.from(String(b?.password ?? "")), want = Buffer.from(DEMO_PASSWORD);
  if (!acc || pw.length !== want.length || !timingSafeEqual(pw, want))
    return Response.json({ error: "Wrong username or password" }, { status: 401 });
  const res = Response.json({ role: acc.role });
  res.headers.append("set-cookie", `${COOKIE}=${makeToken(acc.id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`);
  return res;
}
