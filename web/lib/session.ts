import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { Account, findAccount } from "./accounts";

// shortcut: dev fallback secret. Set SESSION_SECRET in production or anyone can forge a login cookie.
const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-me";
export const COOKIE = "shajar-session";
const mac = (id: string) => createHmac("sha256", SECRET).update(id).digest("hex");

export const makeToken = (id: string) => `${id}.${mac(id)}`;

export function userFromToken(token?: string): Account | null {
  if (!token) return null;
  const [id, sig] = token.split(".");
  if (!id || !sig) return null;
  const want = Buffer.from(mac(id)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return findAccount(id) ?? null;
}

export async function currentUser() {
  return userFromToken((await cookies()).get(COOKIE)?.value);
}
