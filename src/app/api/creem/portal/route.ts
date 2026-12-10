import { portalUrl } from "@/lib/billing/creemServer";
import { withIdentity } from "@/lib/quickDisputes/http";

// «Керувати підпискою»: a one-off link to Creem's customer portal for the signed-in person.
export async function POST(req: Request) {
  return withIdentity(req, (identity) => portalUrl(identity.userId));
}
