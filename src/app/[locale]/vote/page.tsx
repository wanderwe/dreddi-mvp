import type { Metadata } from "next";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { VotePageContent, buildVoteMetadata } from "@/app/vote/content";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return buildVoteMetadata(resolveRouteLocale((await params).locale));
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <VotePageContent locale={resolveRouteLocale((await params).locale)} />;
}
