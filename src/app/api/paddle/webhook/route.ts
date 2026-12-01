import { NextResponse } from "next/server";
import { applySubscriptionEvent, verifyPaddleSignature } from "@/lib/billing/paddleServer";

// Paddle's notifications (Developer tools → Notifications, this URL). Only subscription.* change anything:
// they set the plan. Anything else is acknowledged, so Paddle does not keep retrying it.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyPaddleSignature(raw, req.headers.get("paddle-signature"), process.env.PADDLE_WEBHOOK_SECRET ?? "")) {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }
  const event = JSON.parse(raw) as { event_type?: string; occurred_at?: string; data?: unknown };
  if (!event.event_type?.startsWith("subscription.") || !event.data || !event.occurred_at) {
    return NextResponse.json({ ok: true, ignored: event.event_type ?? null });
  }
  const result = await applySubscriptionEvent(event.data as Parameters<typeof applySubscriptionEvent>[0], event.occurred_at);
  return NextResponse.json({ ok: true, ...result });
}
