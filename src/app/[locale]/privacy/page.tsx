import type { Metadata } from "next";
import { LegalDocumentPage } from "@/app/components/LegalDocumentPage";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata("/privacy", resolveRouteLocale((await params).locale));
}

export default async function LocalizedPrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = resolveRouteLocale((await params).locale);
  return <LegalDocumentPage type="privacy" locale={locale} />;
}
