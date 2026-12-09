"use client";

import { LocalizedLink } from "@/app/components/LocalizedLink";
import { FeedbackModalTrigger } from "@/app/components/FeedbackModal";
import { SocialIcons } from "@/app/components/SocialLinks";
import { getAuthState } from "@/lib/auth/getAuthState";
import { extractLocaleFromPathname } from "@/lib/i18n/routing";
import { useT } from "@/lib/i18n/I18nProvider";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export function AppFooter() {
  const t = useT();
  const pathname = usePathname();
  const pathWithoutLocale = extractLocaleFromPathname(pathname || "/").pathnameWithoutLocale;
  const isEmbedPath = /^\/u\/[^/]+\/embed\/?$/.test(pathWithoutLocale) || (/^\/embed\/agreement\/[^/]+\/?$/.test(pathWithoutLocale) || /^\/embed\/agreements\/[^/]+\/?$/.test(pathWithoutLocale));
  const [canSendFeedback, setCanSendFeedback] = useState(false);
  const year = new Date().getFullYear();
  const commitSha = process.env.NEXT_PUBLIC_COMMIT_SHA;
  const shortSha = commitSha ? commitSha.slice(0, 7) : null;

  useEffect(() => {
    let active = true;

    const loadAuth = async () => {
      const auth = await getAuthState();
      if (!active) return;
      setCanSendFeedback(auth.isLoggedIn);
    };

    void loadAuth();
    return () => {
      active = false;
    };
  }, []);

  if (isEmbedPath) return null;

  return (
    <footer className="border-t border-tone-white/5 bg-tone-950/60 text-tone-400">
      <div className="mx-auto flex w-full max-w-6xl flex-col-reverse items-center justify-between gap-3 px-6 py-6 text-xs sm:flex-row sm:gap-3">
        <div className="flex flex-col-reverse items-center gap-3 sm:flex-row sm:gap-4">
          <span>© {year} Dreddi knows</span>
          {/* The homepage already has them under its buttons. */}
          {pathWithoutLocale !== "/" && <SocialIcons small />}
        </div>
        <div className="flex w-full flex-col items-center gap-1 text-center sm:w-auto sm:flex-row sm:gap-4 sm:text-left">
          {canSendFeedback && (
            <FeedbackModalTrigger
              triggerClassName="cursor-pointer text-tone-400 transition hover:text-accent-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-300/40 rounded-sm"
            />
          )}
          <LocalizedLink href="/privacy" className="transition hover:text-accent-200">
            {t("nav.privacy")}
          </LocalizedLink>
          <LocalizedLink href="/terms" className="transition hover:text-accent-200">
            {t("nav.terms")}
          </LocalizedLink>
          <LocalizedLink href="/pricing" className="transition hover:text-accent-200">
            {t("nav.pricing")}
          </LocalizedLink>
          {/* The support address in sight on every page, signed in or not: payment providers check for it. */}
          <a href="mailto:support@dreddi.com" className="transition hover:text-accent-200">
            support@dreddi.com
          </a>
          {shortSha && (
            <span className="text-[10px] uppercase tracking-[0.15em] text-tone-500">
              build {shortSha}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}

export default AppFooter;
