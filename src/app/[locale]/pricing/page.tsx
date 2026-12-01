import type { Metadata } from "next";
import { buildPricingMetadata, PricingPageContent } from "@/app/pricing/page";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return buildPricingMetadata(resolveRouteLocale((await params).locale));
}

export default async function LocalizedPricingPage({ params }: { params: Promise<{ locale: string }> }) {
  return <PricingPageContent locale={resolveRouteLocale((await params).locale)} />;
}
