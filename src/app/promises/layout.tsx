"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isMockAuthEnabled } from "@/lib/auth/getAuthState";
import { useLocale } from "@/lib/i18n/I18nProvider";
import { localizeLoginPath } from "@/lib/i18n/routing";
import { requireSupabase } from "@/lib/supabaseClient";

export default function PromisesLayout({ children }: { children: React.ReactNode }) {
  const [supabaseError, setSupabaseError] = useState<string | null>(null);
  const pathname = usePathname();
  const locale = useLocale();
  const mockMode = isMockAuthEnabled();
  // A guest may fill a new promise; it asks to sign in when they create it.
  const guestAllowed = /\/promises\/new\/?$/.test(pathname ?? "");
  useEffect(() => {
    let active = true;

    if (mockMode) {
      setSupabaseError(null);
      return () => {
        active = false;
      };
    }

    const syncSession = async () => {
      let supabase;
      try {
        supabase = requireSupabase();
      } catch (error) {
        if (!active) return;
        setSupabaseError(
          error instanceof Error ? error.message : "Authentication is unavailable in this preview."
        );
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      if (!data.session && !guestAllowed) {
        window.location.href = localizeLoginPath(pathname, locale);
      }
    };

    void syncSession();

    let subscription:
      | {
          data: { subscription: { unsubscribe: () => void } };
        }
      | null = null;
    try {
      const supabase = requireSupabase();
      subscription = supabase.auth.onAuthStateChange((_e, session) => {
        if (!active) return;
        if (!session && !guestAllowed) {
          window.location.href = localizeLoginPath(pathname, locale);
        }
      });
    } catch (error) {
      if (active) {
        setSupabaseError(
          error instanceof Error
            ? error.message
            : "Authentication is unavailable in this preview."
        );
      }
    }

    return () => {
      active = false;
      subscription?.data.subscription.unsubscribe();
    };
  }, [locale, pathname, mockMode, guestAllowed]);

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-tone-950 via-[var(--page-wash-via)] to-[var(--page-wash-to)] text-tone-100">
      <div className="absolute inset-0 hero-grid" aria-hidden />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,var(--page-wash-1),transparent_30%),radial-gradient(circle_at_70%_10%,var(--page-wash-2),transparent_28%),radial-gradient(circle_at_60%_70%,var(--page-wash-3),transparent_45%)]" aria-hidden />

      <main className="relative">
        {supabaseError && !mockMode ? (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-16 text-center text-tone-200">
            <h1 className="text-3xl font-semibold text-tone-white">Authentication unavailable</h1>
            <p className="text-sm text-tone-300">{supabaseError}</p>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
