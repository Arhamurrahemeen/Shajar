import { currentUser } from "@/lib/session";

export async function GET() {
  const u = await currentUser();
  return u ? Response.json(u) : Response.json({ error: "login required" }, { status: 401 });
}
