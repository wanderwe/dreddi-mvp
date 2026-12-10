import { createCheckout } from "@/lib/billing/creemServer";
import { withIdentity } from "@/lib/quickDisputes/http";

// «Перейти на Plus / Pro» for someone not yet paying: { plan } → { url } of Creem's checkout page.
// After paying, Creem sends the person back to /pricing?paid=<plan>; the plan itself changes by webhook.
export async function POST(req: Request) {
  const body = (await req.clone().json().catch(() => null)) as { plan?: unknown } | null;
  const origin = new URL(req.url).origin;
  return withIdentity(req, (identity) => createCheckout(identity.userId, body?.plan, origin));
}
