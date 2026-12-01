import { changePlan } from "@/lib/billing/paddleServer";
import { withIdentity } from "@/lib/quickDisputes/http";

// Plus ⇄ Pro for someone already subscribed: { plan: "plus" | "pro", preview?: true }.
// With preview it only returns what would be charged now, for the confirmation on /pricing.
export async function POST(req: Request) {
  const body = (await req.clone().json().catch(() => null)) as { plan?: unknown; preview?: unknown } | null;
  return withIdentity(req, (identity) => changePlan(identity.userId, body?.plan, body?.preview === true));
}
