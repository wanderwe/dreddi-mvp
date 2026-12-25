"use client";

import Link from "next/link";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { useEffect, useState } from "react";
import { UserRound, UsersRound } from "lucide-react";
import { usePathname } from "next/navigation";
import { extractLocaleFromPathname, localizePath } from "@/lib/i18n/routing";
import { DreddiLogo } from "@/app/components/DreddiLogo";
import { LocaleSwitcher } from "@/app/components/LocaleSwitcher";
import { MobileMenu } from "@/app/components/MobileMenu";
import { NewItemMenu } from "@/app/components/NewItemMenu";
import { NotificationBell } from "@/app/components/NotificationBell";
import { ProfileSettingsMenu } from "@/app/components/ProfileSettingsMenu";
import { ThemeSwitcher } from "@/app/components/ThemeSwitcher";
import { IconButton } from "@/app/components/ui/IconButton";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { useSignInHref } from "@/lib/i18n/useSignInHref";
import { supabaseOptional as supabase } from "@/lib/supabaseClient";
import { isAwaitingYourAction } from "@/lib/promiseActions";
import { productFlags } from "@/lib/config/productFlags";
import { markAdminBrowser } from "@/lib/events/client";
import { getPromiseInviteStatus } from "@/lib/promiseAcceptance";
import { resolveExecutorId } from "@/lib/promiseParticipants";
import {
  buildAuthState,
  getAuthState,
  isMockAuthEnabled,
  type AuthState,
} from "@/lib/auth/getAuthState";


export function AppHeader() {
  const t = useT();
  const locale = useLocale();
  const pathname = usePathname();
  const signInHref = useSignInHref();
  const pathWithoutLocale = extractLocaleFromPathname(pathname || "/").pathnameWithoutLocale;
  const isEmbedPath = /^\/u\/[^/]+\/embed\/?$/.test(pathWithoutLocale) || (/^\/embed\/agreement\/[^/]+\/?$/.test(pathWithoutLocale) || /^\/embed\/agreements\/[^/]+\/?$/.test(pathWithoutLocale));
  const [authState, setAuthState] = useState<AuthState>(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem("dreddi_was_logged_in") === "true") {
      return { user: null, profile: null, isLoggedIn: true, isMock: false };
    }
    return buildAuthState(null);
  });
  const [actionQueueCount, setActionQueueCount] = useState(0);
  const [actionQueueHref, setActionQueueHref] = useState("/promises?filter=awaiting_my_action");
  const isAuthenticated = authState.isLoggedIn;
  const showSignIn = !isAuthenticated && pathWithoutLocale !== "/login";
  const linkBaseClasses =
    "cursor-pointer whitespace-nowrap rounded-xl border border-transparent px-3 py-1.5 transition hover:border-accent-300/40 hover:text-accent-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950";

  useEffect(() => {
    let active = true;
    const client = supabase;

    const syncSession = async () => {
      const nextState = await getAuthState();
      if (!active) return;
      setAuthState(nextState);
      window.localStorage.setItem("dreddi_was_logged_in", String(nextState.isLoggedIn));
    };

    void syncSession();

    if (isMockAuthEnabled() || !client) {
      return () => {
        active = false;
      };
    }

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const user = session?.user
        ? { id: session.user.id, email: session.user.email ?? null }
        : null;
      const nextState = buildAuthState(user);
      setAuthState(nextState);
      window.localStorage.setItem("dreddi_was_logged_in", String(nextState.isLoggedIn));
      if (user) {
        void client
          .from("admin_users")
          .select("id")
          .eq("id", user.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data) markAdminBrowser();
          });
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const client = supabase;
    const userId = authState.user?.id;

    if (!authState.isLoggedIn || !userId || !client) {
      setActionQueueCount(0);
      setActionQueueHref("/promises?filter=awaiting_my_action");
      return;
    }

    let active = true;

    const loadCachedCount = () => {
      const cached = window.localStorage.getItem("dreddi_awaiting_action_count");
      if (!cached) return;
      const parsed = Number(cached);
      if (!Number.isNaN(parsed)) setActionQueueCount(parsed);
    };

    const syncCount = async () => {
      const { data, error } = await client
        .from("promises")
        .select(
          "status,counterparty_accepted_at,invite_status,invited_at,accepted_at,declined_at,ignored_at,expires_at,cancelled_at,creator_id,promisor_id,promisee_id,counterparty_id"
        )
        .or(`promisor_id.eq.${userId},promisee_id.eq.${userId},creator_id.eq.${userId},counterparty_id.eq.${userId}`);

      if (!active || error) return;

      let awaitingAsExecutor = 0;
      let awaitingAsCounterparty = 0;

      const count = (data ?? []).filter((row) => {
        const executorId = resolveExecutorId(row);
        const role = executorId && executorId === userId ? "promisor" : "counterparty";
        const isReviewer = executorId !== userId;
        const inviteStatus = getPromiseInviteStatus(row);

        const awaitingMyAction = isAwaitingYourAction({
          status: row.status,
          role,
          inviteStatus,
          isReviewer,
        });

        if (!awaitingMyAction) return false;

        if (role === "promisor") awaitingAsExecutor += 1;
        else awaitingAsCounterparty += 1;

        return true;
      }).length;

      const nextActionQueueHref =
        awaitingAsExecutor > 0 && awaitingAsCounterparty === 0
          ? "/promises?tab=i-am-executor&filter=awaiting_my_action"
          : awaitingAsCounterparty > 0 && awaitingAsExecutor === 0
            ? "/promises?tab=promised-to-me&filter=awaiting_my_action"
            : "/promises?filter=awaiting_my_action";

      setActionQueueCount(count);
      setActionQueueHref(nextActionQueueHref);
      window.localStorage.setItem("dreddi_awaiting_action_count", String(count));
    };

    const onAwaitingActionsUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ count?: number }>;
      const count = customEvent.detail?.count;
      if (typeof count === "number") setActionQueueCount(count);
    };

    loadCachedCount();
    void syncCount();
    window.addEventListener(
      "dreddi:awaiting-actions-updated",
      onAwaitingActionsUpdated as EventListener
    );

    return () => {
      active = false;
      window.removeEventListener(
        "dreddi:awaiting-actions-updated",
        onAwaitingActionsUpdated as EventListener
      );
    };
  }, [authState.isLoggedIn, authState.user]);

  if (isEmbedPath) return null;

  return (
    <header className="relative z-50 border-b border-tone-white/10 bg-tone-black/30/50 backdrop-blur">
      <div className="relative mx-auto flex max-w-6xl flex-nowrap items-center justify-between gap-4 px-6 py-4 md:flex-wrap">
        <LocalizedLink href="/" className="flex min-w-0 cursor-pointer items-center gap-2 text-tone-white">
          <DreddiLogo
            accentClassName="text-xs"
            markClassName="h-11 w-11"
            titleClassName="text-lg"
          />
          {productFlags.showBetaUi ? (
            <span className="inline-flex items-center rounded-full border border-tone-white/10 bg-tone-white/5 px-2 py-0.5 text-[10px] font-semibold lowercase tracking-wide text-tone-200/70">
              beta
            </span>
          ) : null}
        </LocalizedLink>

        <div className="flex items-center gap-3">
          {authState.isMock && (
            <span className="rounded-full border border-warn-300/40 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-warn-200">
              MOCK AUTH
            </span>
          )}
          {isAuthenticated ? (
            <>
              <nav className="hidden w-full flex-nowrap items-center text-sm font-medium text-tone-200 md:flex">
                <div className="flex items-center gap-2 pr-3">
                  <LocalizedLink className={linkBaseClasses} href="/promises">
                    {t("nav.myPromises")}
                  </LocalizedLink>
                  {actionQueueCount > 0 && (
                    <LocalizedLink
                      href={actionQueueHref}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-warn-200/40 bg-amber-300/20 px-2 py-1 text-xs font-semibold text-warn-100 transition"
                    >
                      {t("nav.actionQueueBadge")}
                      <span className="rounded-full bg-amber-200 px-1.5 py-0.5 text-[11px] text-slate-950">{actionQueueCount}</span>
                    </LocalizedLink>
                  )}
                  <LocalizedLink className={linkBaseClasses} href="/decide">
                    {t("nav.disputes")}
                  </LocalizedLink>
                </div>
                <div className="ml-1 flex items-center gap-3">
                  <NewItemMenu />
                  <Tooltip label={t("nav.publicProfiles")} placement="top">
                    <IconButton
                      href={localizePath("/u", locale)}
                      ariaLabel={t("nav.publicProfiles")}
                      icon={<UsersRound className="h-4 w-4" aria-hidden />}
                    />
                  </Tooltip>
                  <Tooltip label={t("nav.notifications")} placement="top">
                    <NotificationBell />
                  </Tooltip>
                  <LocaleSwitcher />
                  <ProfileSettingsMenu />
                </div>
              </nav>
              <div className="flex items-center gap-2 md:hidden">
                <LocaleSwitcher />
                <MobileMenu
                  isAuthenticated={isAuthenticated}
                  actionQueueCount={actionQueueCount}
                  actionQueueHref={actionQueueHref}
                />
              </div>
            </>
          ) : (
            <>
              <nav className="hidden items-center gap-3 text-sm font-medium text-tone-200 md:flex">
                {showSignIn && (
                  <Link
                    href={signInHref}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:translate-y-[-1px] hover:shadow-accent-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950"
                  >
                    {t("auth.login.signInCta")}
                  </Link>
                )}
                <ThemeSwitcher />
                <LocaleSwitcher />
              </nav>
              <div className="flex items-center gap-2 md:hidden">
                <ThemeSwitcher />
                <LocaleSwitcher />
                {/* Signed out, a menu would hold only this one button: show it right here, as a round icon
                    like its neighbours (2026-12-07: the text button crowded a phone's header), green so it
                    still reads as the way in. */}
                {showSignIn && (
                  <Tooltip label={t("auth.login.signInCta")} placement="bottom">
                    <Link
                      href={signInHref}
                      aria-label={t("auth.login.signInCta")}
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-emerald-400 text-slate-950 shadow-lg shadow-accent-500/30 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70"
                    >
                      <UserRound className="h-5 w-5" aria-hidden />
                    </Link>
                  </Tooltip>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default AppHeader;
