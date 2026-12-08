import { currentUser } from "@/lib/session";
import { readingsFor } from "@/lib/plotReadings";
import { read, write } from "@/lib/store";

// Only the factory the offer was sent to can accept or decline it, and only while it is pending.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u || u.role !== "factory") return Response.json({ error: "factories only" }, { status: 403 });
  const status = (await req.json().catch(() => null))?.status;
  if (status !== "accepted" && status !== "declined") return Response.json({ error: "status must be accepted or declined" }, { status: 400 });
  const { id } = await params;
  const d = read();
  const o = d.offers.find((x) => x.id === id && x.factoryId === u.id);
  if (!o) return Response.json({ error: "offer not found" }, { status: 404 });
  if (o.status !== "pending") return Response.json({ error: "offer already answered" }, { status: 409 });
  o.status = status;
  write(d);
  if (status === "accepted") void readingsFor(o.id); // runs in the background; the dashboard shows "Checking from space" until it lands
  return Response.json(o);
}
