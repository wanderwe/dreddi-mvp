import type { Metadata } from "next";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { pageMetadata } from "@/lib/seo";

export { default } from "@/app/decide/new/page";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata("/decide/new", resolveRouteLocale((await params).locale));
}
