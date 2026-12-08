import { currentUser } from "@/lib/session";
import { read, write } from "@/lib/store";
import { MAX_TREES_PER_ACRE, areaAcres } from "@/lib/ledger";

// Factory: offers made to it. Farmer: offers they made. Nobody sees anyone else's.
export async function GET() {
  const u = await currentUser();
  if (!u) return Response.json({ error: "login required" }, { status: 401 });
  const all = read().offers;
  return Response.json(all.filter((o) => (u.role === "factory" ? o.factoryId === u.id : o.farmerId === u.id)));
}

export async function POST(req: Request) {
  const u = await currentUser();
  if (!u || u.role !== "farmer") return Response.json({ error: "farmers only" }, { status: 403 });
  const b = await req.json().catch(() => null);
  const ask = Number(b?.ask);
  const pts = b?.boundary;
  const d = read();
  if (!d.requests.some((r) => r.factoryId === b?.factoryId)) return Response.json({ error: "that factory has no open request" }, { status: 400 });
  const okPts = Array.isArray(pts) && pts.length >= 3 && pts.length <= 200 && pts.every((p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n) && Math.abs(n) <= 180));
  if (!okPts) return Response.json({ error: "draw your land on the map first (at least 3 corners)" }, { status: 400 });
  const acres = +areaAcres(pts).toFixed(2); // computed from the drawn land, never typed
  const trees = Math.round(Number(b?.trees));
  if (!(acres >= 0.1 && acres <= 500)) return Response.json({ error: "the drawn land must be between 0.1 and 500 acres" }, { status: 400 });
  if (!(trees > 0 && trees <= acres * MAX_TREES_PER_ACRE)) return Response.json({ error: `trees must be between 1 and ${Math.floor(acres * MAX_TREES_PER_ACRE)} for ${acres} acres` }, { status: 400 });
  if (!(ask >= 100 && ask <= 1000)) return Response.json({ error: "asking price must be PKR 100 to 1,000 per tree" }, { status: 400 });
  if (d.offers.some((o) => o.factoryId === b.factoryId && o.farmerId === u.id && o.status !== "declined"))
    return Response.json({ error: "you already have an offer with this factory" }, { status: 409 });
  const offer = {
    id: `o${Date.now()}`, factoryId: b.factoryId as string, farmerId: u.id, village: u.village ?? "", acres,
    trees, ask, boundary: pts as [number, number][], status: "pending" as const, createdAt: new Date().toISOString(),
  };
  d.offers.push(offer);
  write(d);
  return Response.json(offer);
}
