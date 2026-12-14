import type { Metadata } from "next";
import { StaticPageLayout } from "@/components/StaticPageLayout";
import { getLocale } from "@/lib/i18n/getLocale";
import { getMessages } from "@/lib/i18n/getMessages";
import { type Locale } from "@/lib/i18n/locales";
import { createTranslator } from "@/lib/i18n/t";
import { alternatesFor } from "@/lib/seo";
import { PricingPlans } from "./PricingPlans";

const translator = async (locale: Locale) => createTranslator(locale, await getMessages(locale));

export async function buildPricingMetadata(locale: Locale): Promise<Metadata> {
  const t = await translator(locale);
  return { title: t("pricing.seoTitle"), description: t("pricing.seoDescription"), alternates: alternatesFor("/pricing", locale) };
}

export async function generateMetadata(): Promise<Metadata> {
  return buildPricingMetadata(await getLocale());
}

export async function PricingPageContent({ locale }: { locale: Locale }) {
  const t = await translator(locale);
  return (
    <StaticPageLayout className="max-w-5xl">
      <header className="mb-10 space-y-3 text-center">
        <h1 className="text-3xl font-semibold text-tone-white sm:text-4xl">{t("pricing.title")}</h1>
        <p className="mx-auto max-w-xl text-sm text-tone-300 sm:text-base">{t("pricing.subtitle")}</p>
      </header>
      <PricingPlans />
    </StaticPageLayout>
  );
}

export default async function PricingPage() {
  return <PricingPageContent locale={await getLocale()} />;
}
