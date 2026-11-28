import { requestBiggerPlan } from "@/lib/billing/server";
import { withIdentity } from "@/lib/quickDisputes/http";

// «Хочу більше спорів» under a used-up monthly limit: saved once per account.
export async function POST(req: Request) {
  return withIdentity(req, (identity) => requestBiggerPlan(identity.userId));
}
