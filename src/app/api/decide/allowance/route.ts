import { getAllowance } from "@/lib/billing/server";
import { withIdentity } from "@/lib/quickDisputes/http";

// What the caller may do next: a guest who already took part signs in first; a signed-in person sees
// how many disputes are left this month.
export async function GET(req: Request) {
  return withIdentity(req, (identity) => getAllowance(identity));
}
