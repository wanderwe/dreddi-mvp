import { getLocale } from "@/lib/i18n/getLocale";
import { CourtHall } from "./CourtHall";
import { buildCourtMetadata } from "./metadata";

export async function generateMetadata() {
  return buildCourtMetadata(await getLocale());
}

export default function Page() {
  return <CourtHall />;
}
