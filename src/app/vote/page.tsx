import type { Metadata } from "next";
import { getLocale } from "@/lib/i18n/getLocale";
import { VotePageContent, buildVoteMetadata } from "./content";

export async function generateMetadata(): Promise<Metadata> {
  return buildVoteMetadata(await getLocale());
}

export default async function Page() {
  return <VotePageContent locale={await getLocale()} />;
}
