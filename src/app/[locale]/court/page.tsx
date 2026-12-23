import { CourtHall } from "@/app/court/CourtHall";
import { buildCourtMetadata } from "@/app/court/metadata";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";

// The title changes when the verdict is announced, without a new build.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return buildCourtMetadata(resolveRouteLocale((await params).locale));
}

export default function Page() {
  return <CourtHall />;
}
