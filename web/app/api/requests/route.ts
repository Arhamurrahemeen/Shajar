import { ACCOUNTS } from "@/lib/accounts";
import { emissionsFor } from "@/lib/emissions";
import { treesFor } from "@/lib/offset";
import { currentUser } from "@/lib/session";
import { read, write } from "@/lib/store";

// Factory: its own tree request. Farmer: every factory's open request (that is how farmers see what is needed).
export async function GET() {
  const u = await currentUser();
  if (!u) return Response.json({ error: "login required" }, { status: 401 });
  const all = read().requests;
  const list = u.role === "factory" ? all.filter((r) => r.factoryId === u.id) : all;
  return Response.json(list.map((r) => ({ ...r, factory: ACCOUNTS.find((a) => a.id === r.factoryId)?.name ?? r.factoryId })));
}

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u || u.role !== "factory" || !u.facilityId) return Response.json({ error: "factories only" }, { status: 403 });
  const pct = Number((await req.json().catch(() => null))?.pct);
  if (!(pct >= 1 && pct <= 100)) return Response.json({ error: "pct must be 1 to 100" }, { status: 400 });
  const { co2e } = await emissionsFor(u.facilityId);
  const d = read();
  const next = { factoryId: u.id, pct, tonnes: co2e, trees: treesFor(co2e, pct), publishedAt: new Date().toISOString() }; // trees computed here, never trusted from the browser
  d.requests = [...d.requests.filter((r) => r.factoryId !== u.id), next];
  write(d);
  return Response.json(next);
}
