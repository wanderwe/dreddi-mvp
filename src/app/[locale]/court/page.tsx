import { CourtHall } from "@/app/court/CourtHall";
import { buildCourtMetadata } from "@/app/court/metadata";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return buildCourtMetadata(resolveRouteLocale((await params).locale));
}

export default function Page() {
  return <CourtHall />;
}
