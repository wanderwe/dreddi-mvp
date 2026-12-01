import { portalUrl } from "@/lib/billing/paddleServer";
import { withIdentity } from "@/lib/quickDisputes/http";

// «Керувати підпискою»: a one-off link to Paddle's customer portal for the signed-in person.
export async function POST(req: Request) {
  return withIdentity(req, (identity) => portalUrl(identity.userId));
}
