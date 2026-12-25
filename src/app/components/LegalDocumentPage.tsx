import { LegalDocumentContent } from "@/app/components/LegalDocumentContent";
import { getLocale } from "@/lib/i18n/getLocale";
import { type Locale } from "@/lib/i18n/locales";
import { getMessages } from "@/lib/i18n/getMessages";
import { createTranslator } from "@/lib/i18n/t";
import { getLegalDocument, type LegalDocumentType } from "@/lib/legalDocuments";

const formatDate = (value: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(value));

export async function LegalDocumentPage({
  type,
  locale: localeOverride,
}: {
  type: LegalDocumentType;
  locale?: Locale;
}) {
  const locale = localeOverride ?? (await getLocale());
  const messages = await getMessages(locale);
  const t = createTranslator(locale, messages);
  const { document, error } = await getLegalDocument(type, locale);

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--surface-page)] text-tone-100">

      <main className="relative mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-12">
        <div className="rounded-3xl border border-tone-white/10 bg-[var(--surface-card)] p-5 sm:p-8">
          {document ? (
            <>
              <p className="text-sm font-medium text-accent-200">
                {t("legal.sectionEyebrow")}
              </p>
              <h1 className="mt-3 text-3xl font-semibold text-tone-white">
                {document.title}
              </h1>
              <p className="mt-2 text-sm text-tone-400">
                {t("legal.lastUpdated", { date: formatDate(document.updated_at, locale) })}
              </p>
              <div className="mt-8">
                <LegalDocumentContent content={document.content} />
              </div>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-semibold text-tone-white">
                {t("legal.unavailableTitle")}
              </h1>
              <p className="mt-4 text-sm text-tone-300">
                {t("legal.unavailableBody")}
              </p>
              {error ? (
                <p className="mt-2 text-xs text-danger-300">{error}</p>
              ) : null}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
