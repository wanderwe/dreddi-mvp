import { NextResponse } from "next/server";
import { verifyCreemSignature, type CreemSubscription } from "@/lib/billing/creem";
import { applySubscription, cancelRefunded } from "@/lib/billing/creemServer";

// Creem's webhooks (Developers → Webhooks, this URL). subscription.* and checkout.completed set the plan;
// refund.created cancels a subscription still running. Anything else is acknowledged, so Creem does not
// keep retrying it. A failure answers 500, and Creem retries (up to 5 times within a day).
type Event = { id?: string; eventType?: string; created_at?: number; object?: Record<string, unknown> };

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyCreemSignature(raw, req.headers.get("creem-signature"), process.env.CREEM_WEBHOOK_SECRET ?? "")) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }
  const event = JSON.parse(raw) as Event;
  const type = event.eventType ?? "";
  const object = event.object;
  const createdAt = new Date(typeof event.created_at === "number" ? event.created_at : Date.now()).toISOString();
  if (!object) return NextResponse.json({ ok: true, ignored: type });

  if (type.startsWith("subscription.")) {
    const result = await applySubscription(object as unknown as CreemSubscription, createdAt);
    return NextResponse.json({ ok: true, ...result });
  }
  if (type === "checkout.completed" && object.subscription && typeof object.subscription === "object") {
    const result = await applySubscription(
      object.subscription as CreemSubscription,
      createdAt,
      object.metadata as Record<string, unknown> | null
    );
    return NextResponse.json({ ok: true, ...result });
  }
  if (type === "refund.created") {
    const result = await cancelRefunded(object.subscription);
    return NextResponse.json({ ok: true, ...result });
  }
  return NextResponse.json({ ok: true, ignored: type });
}
