import type { Metadata } from "next";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { pageMetadata } from "@/lib/seo";

export { default } from "@/app/page";

// The homepage alone is canonical to itself, in both languages. Other pages set their own or none.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = resolveRouteLocale((await params).locale);
  return pageMetadata("/", locale);
}
