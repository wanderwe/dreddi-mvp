import { requestBiggerPlan } from "@/lib/billing/server";
import { withIdentity } from "@/lib/quickDisputes/http";

// «Перейти на Plus / Pro» on /pricing: { plan: "plus" | "pro" }, one request per account.
export async function POST(req: Request) {
  const body = (await req.clone().json().catch(() => null)) as { plan?: unknown } | null;
  return withIdentity(req, (identity) => requestBiggerPlan(identity.userId, body?.plan));
}
