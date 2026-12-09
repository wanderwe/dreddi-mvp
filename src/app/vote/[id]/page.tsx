import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/getLocale";
import { VotePageContent, buildVoteMetadata } from "../content";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return buildVoteMetadata(await getLocale(), (await params).id);
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <VotePageContent locale={await getLocale()} caseId={(await params).id} />;
}
