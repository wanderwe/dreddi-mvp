import type { Metadata } from "next";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { pageMetadata } from "@/lib/seo";

export { default } from "@/app/promises/new/page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata("/promises/new", resolveRouteLocale((await params).locale));
}
