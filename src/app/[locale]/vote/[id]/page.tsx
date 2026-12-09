import type { Metadata } from "next";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { VotePageContent, buildVoteMetadata } from "@/app/vote/content";

// /vote/<dispute>: the same list with that dispute first, for links from reels and shares.
type Params = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, id } = await params;
  return buildVoteMetadata(resolveRouteLocale(locale), id);
}

export default async function Page({ params }: Params) {
  const { locale, id } = await params;
  return <VotePageContent locale={resolveRouteLocale(locale)} caseId={id} />;
}
