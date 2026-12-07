import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppFooter } from "@/app/components/AppFooter";
import { AppHeader } from "@/app/components/AppHeader";
import { DeletedAccountGuard } from "@/app/components/DeletedAccountGuard";
import { DocumentLanguageSync } from "@/app/components/DocumentLanguageSync";
import { InstallBanner } from "@/app/components/InstallBanner";
import { ServiceWorkerRegistration } from "@/app/components/ServiceWorkerRegistration";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import { getMessages } from "@/lib/i18n/getMessages";
import { resolveRouteLocale } from "@/lib/i18n/resolveRouteLocale";
import { getLandingCopy } from "@/lib/landingCopy";

const OG_COPY = {
  en: {
    title: "Promised? Dreddi knows",
    locale: "en_US",
  },
  uk: {
    title: "Пообіцяв? Dreddi знає",
    locale: "uk_UA",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = resolveRouteLocale((await params).locale);
  // The description is the homepage subtitle, so a link preview and the page never drift apart.
  const copy = {
    ...(OG_COPY[locale] ?? OG_COPY.en),
    description: getLandingCopy(locale).hero.description.replace(/\s*\n\s*/g, " "),
  };

  return {
    title: copy.title,
    description: copy.description,
    // No canonical here: every page would inherit the homepage as its canonical, and Telegram then shows
    // the homepage's preview for any link (a dispute, an invite). The homepage sets its own.
    openGraph: {
      title: copy.title,
      description: copy.description,
      locale: copy.locale,
      type: "website",
    },
    twitter: {
      title: copy.title,
      description: copy.description,
      card: "summary",
    },
  };
}

export default async function LocalizedLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const locale = resolveRouteLocale((await params).locale);
  const messages = getMessages(locale);

  return (
    <I18nProvider locale={locale} messages={messages}>
      <div className="flex min-h-screen flex-col">
        <DocumentLanguageSync locale={locale} />
        <DeletedAccountGuard />
        <ServiceWorkerRegistration />
        <AppHeader />
        <div className="flex-1">{children}</div>
        <AppFooter />
        <InstallBanner />
      </div>
    </I18nProvider>
  );
}
