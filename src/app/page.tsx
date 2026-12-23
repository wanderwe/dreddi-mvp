"use client";

import { LocalizedLink } from "@/app/components/LocalizedLink";
import { userError } from "@/lib/userError";
import { DecideEntry } from "@/app/decide/DecideEntry";
import { CourtBanner } from "@/app/court/CourtBanner";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { StatusPill, StatusPillTone } from "@/app/components/ui/StatusPill";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { DreddiLogoMark } from "@/app/components/DreddiLogo";
import { getAuthState, isMockAuthEnabled } from "@/lib/auth/getAuthState";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { getLandingCopy } from "@/lib/landingCopy";
import { supabaseOptional as supabase } from "@/lib/supabaseClient";
import { PromiseStatus, isPromiseStatus } from "@/lib/promiseStatus";
import { formatDealMeta } from "@/lib/formatDealMeta";
import { getPromiseUiStatus, PromiseUiStatus } from "@/lib/promiseUiStatus";
import { productFlags } from "@/lib/config/productFlags";
import AgreementNetworkBackground from "@/components/AgreementNetworkBackground";
import { SocialLinks } from "@/app/components/SocialLinks";
import { setAuthHint } from "@/lib/authHint";

type DealRow = {
  id: string;
  title: string;
  // A longer title for where the card is wide (the demo only): the short one fits a phone.
  wideTitle?: string;
  status: PromiseStatus;
  uiStatus: PromiseUiStatus;
  meta?: string;
  due_at?: string | null;
  created_at?: string | null;
  completed_at?: string | null;
  confirmed_at?: string | null;
  disputed_at?: string | null;
  declined_at?: string | null;
  invite_status?: string | null;
  accepted_at?: string | null;
  counterparty_accepted_at?: string | null;
  ignored_at?: string | null;
  expires_at?: string | null;
  cancelled_at?: string | null;
};

type DemoDealSource = {
  id: string;
  titleKey: string;
  // Who promised whom («Макс → тобі», «Собі»), shown before the date: without it every demo row read as
  // a promise to oneself.
  partiesKey: string;
  status: PromiseStatus;
  due_at?: string | null;
  created_at?: string | null;
  completed_at?: string | null;
  confirmed_at?: string | null;
  disputed_at?: string | null;
  declined_at?: string | null;
};

// Static dates that fit the titles: a late flight, the 10 kg lost by the end of May («до літа»), the
// money «до кінця місяця» disputed on its last day. The card shows no year, so they never look stale.
const DEMO_DEALS: DemoDealSource[] = [
  {
    id: "demo-1",
    titleKey: "landing.demoDeals.deal1.title",
    partiesKey: "landing.demoDeals.deal1.parties",
    status: "active",
    due_at: "2026-12-14T01:30:00",
  },
  {
    id: "demo-2",
    titleKey: "landing.demoDeals.deal2.title",
    partiesKey: "landing.demoDeals.deal2.parties",
    status: "confirmed",
    confirmed_at: "2026-05-28T10:15:00",
  },
  {
    id: "demo-3",
    titleKey: "landing.demoDeals.deal3.title",
    partiesKey: "landing.demoDeals.deal3.parties",
    status: "disputed",
    disputed_at: "2026-11-30T21:00:00",
  },
];

type ReputationResponse = {
  reputation: {
    user_id: string;
    score: number;
    confirmed_count: number;
    confirmed_with_deadline_count: number;
    disputed_count: number;
    on_time_count: number;
    total_promises_completed: number;
    updated_at: string;
  };
  recent_events: {
    id: string;
    kind: string;
    delta: number;
    created_at: string;
    meta: Record<string, unknown>;
    promise?: { title?: string | null } | null;
  }[];
};

type DealRowProps = {
  item: DealRow;
  href?: string;
  isClickable?: boolean;
  metaText: string;
  statusLabels: Record<PromiseUiStatus, string>;
};

const BETA_BANNER_DISMISSED_KEY = "dreddi_banner_beta_v1_dismissed";

function TruncatedDealTitle({
  title,
  className,
  wrapperClassName = "",
}: {
  title: string;
  className: string;
  // Shows or hides the whole row title (with its tooltip) by screen width.
  wrapperClassName?: string;
}) {
  const titleRef = useRef<HTMLSpanElement | null>(null);

  const isTitleTruncated = useCallback(() => {
    const titleElement = titleRef.current;
    if (!titleElement) return false;

    return titleElement.scrollWidth > titleElement.clientWidth + 1;
  }, []);

  return (
    <Tooltip
      label={title}
      className={`w-full min-w-0 ${wrapperClassName}`}
      placement="top"
      shouldOpen={isTitleTruncated}
    >
      <span
        ref={titleRef}
        className={className}
      >
        {title}
      </span>
    </Tooltip>
  );
}

function DealRow({
  item,
  href,
  isClickable = true,
  metaText,
  statusLabels,
}: DealRowProps) {
  const baseClass = "flex w-full min-w-0 items-start justify-between gap-3 py-2.5 text-tone-200";
  const interactiveClass = isClickable ? "transition hover:text-tone-white" : "cursor-default";
  const titleClass = "block w-full truncate text-sm font-medium text-tone-100";
  const metaClass = "mt-1 truncate text-xs text-tone-400";
  const statusPillToneMap: Record<PromiseUiStatus, StatusPillTone> = {
    active: "neutral",
    completed_by_promisor: "attention",
    confirmed: "success",
    disputed: "danger",
    declined: "danger",
    awaiting_acceptance: "neutral",
    awaiting_creator_confirmation: "attention",
    expired: "attention",
    cancelled_by_creator: "danger",
  };

  const content = (
    <>
      <div className="min-w-0 flex-1">
        {item.wideTitle ? (
          <>
            {/* Wide: a phone in landscape and up (sm), and from lg on; the card is narrow beside the text at md. */}
            <TruncatedDealTitle title={item.title} className={titleClass} wrapperClassName="sm:hidden! md:inline-flex! lg:hidden!" />
            <TruncatedDealTitle title={item.wideTitle} className={titleClass} wrapperClassName="hidden! sm:inline-flex! md:hidden! lg:inline-flex!" />
          </>
        ) : (
          <TruncatedDealTitle title={item.title} className={titleClass} />
        )}
        {metaText ? <div className={metaClass}>{metaText}</div> : null}
      </div>
      <StatusPill
        label={statusLabels[item.uiStatus] ?? item.uiStatus}
        tone={statusPillToneMap[item.uiStatus] ?? "neutral"}
        marker="none"
        className="shrink-0 px-2 py-1 text-xs"
      />
    </>
  );

  if (!isClickable || !href) {
    return <div className={`${baseClass} ${interactiveClass}`}>{content}</div>;
  }

  return (
    <LocalizedLink href={href} className={`${baseClass} ${interactiveClass}`}>
      {content}
    </LocalizedLink>
  );
}

function MetricValue({
  isLoading,
  value,
  className,
}: {
  isLoading: boolean;
  value: string | number;
  className?: string;
}) {
  return (
    <div className={className}>
      {isLoading ? (
        <span
          className="block h-8 w-20 animate-pulse rounded-lg bg-tone-white/15"
          aria-hidden="true"
        />
      ) : (
        value
      )}
    </div>
  );
}

const metricsPanelClass =
  "score-metrics-panel mt-3 block rounded-2xl border border-tone-white/10 bg-tone-white/[0.03] px-4 py-4 sm:px-5 sm:py-3 md:px-4 md:py-3";
const metricsPanelLinkClass =
  "transition-[background,box-shadow,border-color] duration-300 ease-out hover:border-tone-white/15 hover:bg-tone-white/[0.05] hover:shadow-[0_16px_30px_var(--elevated-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/60";

// Signed in, the metrics lead to the user's profile, where they are broken down. The demo has no profile.
function MetricsPanel({ href, children }: { href: string | null; children: ReactNode }) {
  if (!href) return <div className={metricsPanelClass}>{children}</div>;
  return (
    <LocalizedLink href={href} className={`${metricsPanelClass} ${metricsPanelLinkClass}`}>
      {children}
    </LocalizedLink>
  );
}

export default function Home() {
  const locale = useLocale();
  const t = useT();
  const copy = useMemo(() => getLandingCopy(locale), [locale]);
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [isBannerStateReady, setIsBannerStateReady] = useState(false);
  const [recentDeals, setRecentDeals] = useState<DealRow[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentError, setRecentError] = useState<string | null>(null);
  const [reputation, setReputation] = useState<ReputationResponse | null>(null);
  const [reputationLoading, setReputationLoading] = useState(false);
  const [reputationError, setReputationError] = useState<string | null>(null);
  const [profileHandle, setProfileHandle] = useState<string | null>(null);
  const mockMode = isMockAuthEnabled();
  const isAuthenticated = Boolean(email);
  const showAuthenticatedCta = ready && isAuthenticated;
  // On a phone a signed-in person gets a compact home (no hero). Until the session is read both
  // versions render and the auth hint in <html> hides one, so the hero does not flash.
  const memberMobile = ready && isAuthenticated;
  const showMemberMobile = !ready || isAuthenticated;
  const guestMobileCls = memberMobile ? "hidden md:flex" : ready ? "flex" : "flex mobile-guest-only";
  const guestMobileBlockCls = memberMobile ? "hidden md:block" : ready ? "" : "mobile-guest-only";
  const memberMobileCls = ready ? "" : "mobile-member-only";
  const showBetaUi = productFlags.showBetaUi;
  const demoDealsSource: DemoDealSource[] = useMemo(
    () => DEMO_DEALS,
    []
  );
  const demoDeals: DealRow[] = useMemo(
    () =>
      demoDealsSource.map((deal) => {
        return {
          id: deal.id,
          title: t(deal.titleKey),
          wideTitle: t(deal.titleKey.replace(/\.title$/, ".wideTitle")),
          status: deal.status,
          uiStatus: deal.status,
          due_at: deal.due_at ?? null,
          created_at: deal.created_at ?? null,
          completed_at: deal.completed_at ?? null,
          confirmed_at: deal.confirmed_at ?? null,
          disputed_at: deal.disputed_at ?? null,
          declined_at: deal.declined_at ?? null,
        };
      }),
    [demoDealsSource, t]
  );

  const statusLabels: Record<PromiseUiStatus, string> = {
    active: copy.recentDeals.status.active,
    completed_by_promisor: copy.recentDeals.status.completedByPromisor,
    confirmed: copy.recentDeals.status.confirmed,
    disputed: copy.recentDeals.status.disputed,
    declined: copy.recentDeals.status.declined,
    awaiting_acceptance: t("promises.status.awaitingInviteAcceptance"),
    awaiting_creator_confirmation: t("promises.status.awaitingCreatorConfirmation"),
    expired: t("promises.inviteStatus.expired"),
    cancelled_by_creator: t("promises.inviteStatus.cancelled_by_creator"),
  };


  // hour12: the English demo shows US time («1:30 AM»); real promises keep 24-hour for now.
  const getMetaText = (item: DealRow, { hour12 = false }: { hour12?: boolean } = {}) => {
    if (item.meta) {
      return item.meta;
    }
    return formatDealMeta(
      item,
      locale,
      {
        created: (date) => t("deal.meta.created", { date }),
        due: (date) => t("deal.meta.due", { date }),
        closed: (date) => t("deal.meta.closed", { date }),
      },
      { hour12 }
    );
  };

  const getRecentDealActionTime = (item: DealRow) => {
    const candidates = [
      item.disputed_at,
      item.confirmed_at,
      item.declined_at,
      item.completed_at,
      item.counterparty_accepted_at,
      item.accepted_at,
      item.created_at,
    ].filter((value): value is string => Boolean(value));

    return candidates.reduce((latest, current) => {
      const currentTime = new Date(current).getTime();
      return Number.isFinite(currentTime) && currentTime > latest ? currentTime : latest;
    }, 0);
  };

  useEffect(() => {
    if (!showBetaUi) {
      setIsBannerDismissed(true);
      setIsBannerStateReady(true);
      return;
    }

    if (typeof window === "undefined") {
      return;
    }

    try {
      setIsBannerDismissed(window.localStorage.getItem(BETA_BANNER_DISMISSED_KEY) === "1");
    } catch {
      setIsBannerDismissed(false);
    } finally {
      setIsBannerStateReady(true);
    }
  }, [showBetaUi]);

  const dismissBetaBanner = () => {
    setIsBannerDismissed(true);
    if (typeof window === "undefined") {
      return;
    }

    try {
      window.localStorage.setItem(BETA_BANNER_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage write errors (private mode, blocked storage, etc.).
    }
  };

  useEffect(() => {
    let active = true;
    const client = supabase;

    const syncSession = async () => {
      const authState = await getAuthState();
      if (!active) return;
      setEmail(authState.user?.email ?? null);
      setAuthHint(Boolean(authState.user));
      setReady(true);
    };

    void syncSession();

    if (mockMode || !client) {
      return () => {
        active = false;
      };
    }

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setEmail(session?.user?.email ?? null);
      setAuthHint(Boolean(session?.user));
      setReady(true);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [mockMode]);

  useEffect(() => {
    let cancelled = false;
    const client = supabase;

    const loadRecentDeals = async () => {
      if (mockMode) {
        setRecentDeals(demoDeals);
        setRecentError(null);
        setRecentLoading(false);
        return;
      }

      if (!client) {
        setRecentDeals([]);
        setRecentError(null);
        setRecentLoading(false);
        return;
      }

      if (!email) {
        setRecentDeals([]);
        setRecentError(null);
        setRecentLoading(false);
        return;
      }

      setRecentLoading(true);
      setRecentError(null);

      const { data: userData, error: userErr } = await client.auth.getUser();
      const userId = userData.user?.id;

      if (userErr || !userId) {
        if (!cancelled) {
          setRecentError(userError(userErr, copy.errors.userSession));
          setRecentLoading(false);
        }
        return;
      }

      const { data, error } = await client
        .from("promises")
        .select("id,title,status,due_at,created_at,completed_at,confirmed_at,disputed_at,declined_at,invite_status,accepted_at,counterparty_accepted_at,ignored_at,expires_at,cancelled_at")
        .neq("status", "expired")
        .or(`promisor_id.eq.${userId},promisee_id.eq.${userId},creator_id.eq.${userId},counterparty_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(20);

      if (cancelled) return;

      if (error) {
        setRecentError(userError(error, t("common.errors.generic")));
      } else {
        const normalized: DealRow[] = (data ?? []).flatMap((row) => {
          if (!isPromiseStatus(row.status)) return [];
          return [
            {
              id: row.id,
              title: row.title,
              status: row.status as PromiseStatus,
              uiStatus: getPromiseUiStatus({
                status: row.status as PromiseStatus,
                invite_status: row.invite_status,
                accepted_at: row.accepted_at,
                counterparty_accepted_at: row.counterparty_accepted_at,
                declined_at: row.declined_at,
                ignored_at: row.ignored_at,
                expires_at: row.expires_at,
                cancelled_at: row.cancelled_at,
              }),
              due_at: row.due_at,
              created_at: row.created_at,
              completed_at: row.completed_at,
              confirmed_at: row.confirmed_at,
              disputed_at: row.disputed_at,
              declined_at: row.declined_at,
              invite_status: row.invite_status,
              accepted_at: row.accepted_at,
              counterparty_accepted_at: row.counterparty_accepted_at,
              ignored_at: row.ignored_at,
              expires_at: row.expires_at,
              cancelled_at: row.cancelled_at,
            },
          ];
        });

        setRecentDeals(
          normalized
            .filter(
              (deal) =>
                deal.uiStatus !== "expired" && deal.uiStatus !== "cancelled_by_creator"
            )
            .sort((a, b) => getRecentDealActionTime(b) - getRecentDealActionTime(a))
            .slice(0, 3)
        );
      }

      setRecentLoading(false);
    };

    void loadRecentDeals();

    return () => {
      cancelled = true;
    };
  }, [email, mockMode, demoDeals]);

  useEffect(() => {
    let cancelled = false;
    const client = supabase;

    const loadReputation = async () => {
      if (mockMode) {
        setReputation(null);
        setReputationError(null);
        setReputationLoading(false);
        return;
      }

      if (!client) {
        setReputation(null);
        setReputationError(null);
        setReputationLoading(false);
        return;
      }

      if (!email) {
        setReputation(null);
        setReputationError(null);
        setReputationLoading(false);
        return;
      }

      setReputationLoading(true);
      setReputationError(null);

      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      const token = sessionData.session?.access_token;

      if (sessionError || !token) {
        if (!cancelled) {
          setReputationError(userError(sessionError, copy.errors.notAuthenticated));
          setReputationLoading(false);
        }
        return;
      }

      const res = await fetch("/api/reputation/me", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (cancelled) return;

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setReputationError(userError(body.error, copy.errors.reputation));
      } else {
        const body = (await res.json()) as ReputationResponse;
        setReputation(body);
        if (process.env.NODE_ENV !== "production") {
          console.info("dashboard on-time metrics", {
            confirmed: body.reputation.confirmed_count,
            disputed: body.reputation.disputed_count,
            confirmedWithDeadline: body.reputation.confirmed_with_deadline_count,
            onTime: body.reputation.on_time_count,
            totalCompleted: body.reputation.total_promises_completed,
          });
        }
      }

      setReputationLoading(false);
    };

    void loadReputation();

    return () => {
      cancelled = true;
    };
  }, [email, mockMode]);

  useEffect(() => {
    let cancelled = false;
    const client = supabase;
    if (mockMode || !client || !email) {
      setProfileHandle(null);
      return;
    }

    const loadHandle = async () => {
      const { data: sessionData } = await client.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) return;
      const { data } = await client.from("profiles").select("handle").eq("id", userId).maybeSingle();
      if (!cancelled) setProfileHandle(data?.handle ?? null);
    };

    void loadHandle();

    return () => {
      cancelled = true;
    };
  }, [email, mockMode]);

  const rep = reputation?.reputation;
  const score = rep?.score ?? 50;
  const confirmedCount = rep?.confirmed_count ?? 0;
  const confirmedWithDeadlineCount = rep?.confirmed_with_deadline_count ?? 0;
  const disputedCount = rep?.disputed_count ?? 0;
  const demoMetrics = {
    score: 78,
    confirmed: 24,
    disputed: 1,
  };
  const onTimeCount = rep?.on_time_count ?? 0;
  const onTimePercentage =
    confirmedWithDeadlineCount > 0
      ? Math.round((onTimeCount / confirmedWithDeadlineCount) * 100)
      : null;
  const onTimeSummary = onTimePercentage === null ? null : `${onTimePercentage}%`;
  const hasDueDateDeals = confirmedWithDeadlineCount > 0;
  const onTimeLineValue = !isAuthenticated
    ? "92%"
    : reputationLoading
      ? copy.loading.placeholder
      : hasDueDateDeals
        ? onTimeSummary
        : copy.score.onTime.empty;
  const scoreValue = !isAuthenticated ? demoMetrics.score : score;
  const confirmedValue = !isAuthenticated ? demoMetrics.confirmed : confirmedCount;
  const disputedValue = !isAuthenticated ? demoMetrics.disputed : disputedCount;
  const recentDealsHref = isAuthenticated ? "/promises" : "/login";
  const recentDealsLimited = recentDeals.slice(0, 3);
  const recentDealsTitle = copy.recentDeals.title;
  const showBetaBanner = showBetaUi && ready && isAuthenticated && isBannerStateReady && !isBannerDismissed;

  const renderMultiline = (text: string) =>
    text.split("\n").map((line, index) => (
      <span
        key={`${line}-${index}`}
        className={index === 0 ? "block" : "mt-0.5 block"}
      >
        {line}
      </span>
    ));

  // The promises card: a demo for a guest, the person's own numbers and promises once signed in,
  // where it also carries the main action.
  const renderPromisesCard = (member: boolean) => (
    <div className="glass-panel relative h-full w-full overflow-hidden rounded-3xl border-tone-white/10 px-4 pb-5 pt-4 sm:px-8 sm:pb-8 sm:pt-6">
      <div className="absolute inset-0 bg-gradient-to-br from-tone-white/5 via-tone-900/5 to-tone-white/[0.02]" aria-hidden />
      <div
        className="pointer-events-none absolute inset-0 rounded-3xl"
        style={{
          background:
            "linear-gradient(160deg, rgba(255,255,255,0.14), rgba(255,255,255,0.03) 35%, rgba(255,255,255,0) 60%)",
        }}
        aria-hidden
      />
      <div className="relative flex flex-col gap-3 sm:gap-4">
        <div className="flex items-center justify-between">
          <DreddiLogoMark className="h-10 w-10" />
          <div className="flex items-center gap-2">
            {member || email ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-white/5 px-2.5 py-1 text-[11px] text-tone-300 ring-1 ring-tone-white/10">
                <span className="status-pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-300/80" />
                {copy.score.live}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-white/5 px-2.5 py-1 text-[11px] text-tone-300 ring-1 ring-tone-white/10">
                <span className="h-1.5 w-1.5 rounded-full bg-tone-400/70" />
                {/* A guest sees made-up numbers: say so, so they never pass for real stats. */}
                {copy.score.demoBadge}
              </span>
            )}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium text-tone-300/95">
            {copy.score.overviewLabel}
          </p>
          <MetricsPanel
            href={isAuthenticated && profileHandle ? `/u/${encodeURIComponent(profileHandle)}` : null}
          >
            <div className={member ? "grid grid-cols-3 divide-x divide-tone-white/10" : "grid grid-cols-1 divide-y divide-tone-white/10 sm:grid-cols-3 sm:divide-y-0 sm:divide-x"}>
              <div className={member ? "px-3 py-1 first:pl-0 sm:px-4" : "py-2 sm:px-4 sm:py-1"}>
                <div className="text-[11px] uppercase tracking-[0.08em] text-tone-400">{copy.score.shortLabel}</div>
                <MetricValue
                  isLoading={reputationLoading}
                  value={scoreValue}
                  className="mt-1 text-3xl font-semibold leading-none text-tone-white sm:text-[2.05rem]"
                />
              </div>

              <div className={member ? "px-3 py-1 first:pl-0 sm:px-4" : "py-2 sm:px-4 sm:py-1"}>
                <div className="text-[11px] uppercase tracking-[0.08em] text-tone-400">
                  {copy.score.cards.confirmed}
                </div>
                <MetricValue
                  isLoading={reputationLoading}
                  value={confirmedValue}
                  className="mt-1 text-3xl font-semibold leading-none text-tone-white"
                />
              </div>

              <div className={member ? "px-3 py-1 first:pl-0 sm:px-4" : "py-2 sm:px-4 sm:py-1"}>
                <div className="text-[11px] uppercase tracking-[0.08em] text-tone-400">
                  {copy.score.cards.disputed}
                </div>
                <MetricValue
                  isLoading={reputationLoading}
                  value={disputedValue}
                  className="mt-1 text-3xl font-semibold leading-none text-tone-white"
                />
              </div>
            </div>
          </MetricsPanel>
        </div>

        <p className="text-sm text-tone-400">
          {copy.score.onTime.label}: {onTimeLineValue}
        </p>

          {reputationError && isAuthenticated && (
            <div className="rounded-xl border border-danger-400/30 bg-red-500/10 px-4 py-3 text-xs text-danger-200">
              {reputationError}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between text-sm text-tone-300">
              <span>{recentDealsTitle}</span>
              <LocalizedLink
                href={recentDealsHref}
                className="text-xs font-medium text-tone-400 transition hover:text-tone-200"
              >
                {copy.recentDeals.seeAll}
              </LocalizedLink>
            </div>
            {!isAuthenticated ? (
              <div className="mt-3">
                <div className="mt-1 divide-y divide-tone-white/10 text-sm">
                  {demoDeals.map((item, index) => (
                    <DealRow
                      key={item.id}
                      item={item}
                      isClickable={false}
                      metaText={`${t(demoDealsSource[index].partiesKey)} · ${getMetaText(item, { hour12: locale === "en" })}`}
                      statusLabels={statusLabels}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <>
                {recentError && (
                  <div className="mt-3 rounded-xl border border-danger-400/30 bg-red-500/10 px-3 py-2 text-xs text-danger-200">
                    {recentError}
                  </div>
                )}

                <div className="mt-1 text-sm">
                  {reputationLoading || recentLoading ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="h-[52px] animate-pulse rounded-xl bg-tone-white/5" />
                      ))}
                    </div>
                  ) : recentDeals.length === 0 ? (
                    <div className="rounded-xl bg-tone-white/[0.03] px-3 py-3 text-xs text-tone-400">
                      {copy.recentDeals.empty}
                    </div>
                  ) : (
                    <div className="divide-y divide-tone-white/10">
                      {recentDealsLimited.map((item) => (
                        <DealRow
                          key={item.id}
                          item={item}
                          href={`/promises/${item.id}?from=dashboard`}
                          metaText={getMetaText(item)}
                          statusLabels={statusLabels}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
          {member ? (
            <LocalizedLink
              href="/promises/new"
              // Outlined: on a phone the dispute button sits right below, and it gets the one green.
              className="mt-1 h-12 w-full rounded-xl border border-tone-white/15 px-6 py-3 text-center text-base font-semibold text-tone-white transition hover:border-accent-300/50 hover:text-accent-200"
            >
              {copy.cta.createPromise}
            </LocalizedLink>
          ) : null}
      </div>
    </div>
  );

  return (
    <main className="relative min-h-screen overflow-hidden bg-tone-950 text-tone-100">
      <AgreementNetworkBackground />
      <div className="absolute inset-0 hero-grid" aria-hidden />

      {showBetaBanner ? (
        <div className="relative mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
          <div className="rounded-2xl border border-warn-300/25 bg-gradient-to-r from-warn-500/15 via-tone-900/20 to-alert-500/10 px-4 py-2 text-sm text-tone-50 shadow-[0_8px_24px_var(--banner-shadow)] backdrop-blur">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.5)]" aria-hidden />
              <p className="flex-1 text-sm text-tone-100/80">
                {t("landing.betaBanner.body")}
              </p>
              <button
                type="button"
                onClick={dismissBetaBanner}
                aria-label={t("landing.betaBanner.dismiss")}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-tone-white/10 text-tone-200/80 transition-colors duration-150 hover:bg-tone-white/5 hover:text-tone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <CourtBanner />

      {/* On a wide screen the hero leaves room for the header and the courtroom banner above and the social links below (about 13rem),
          so both gaps shrink alike and the links still fit on the first screen. On a wide screen everyone
          gets this layout. On a phone a signed-in person gets the compact one below instead: they already
          know what Dreddi is, and their own promises should be on the first screen. */}
      <div className={`relative mx-auto min-h-screen w-full max-w-6xl flex-col gap-6 px-4 pb-12 pt-10 sm:px-6 md:min-h-[calc(100svh-13rem)] md:gap-16 md:flex-row md:items-center md:py-8 ${guestMobileCls}`}>
        <div className="flex flex-1 flex-col gap-4 md:gap-7">
          <div className="order-1 space-y-3 sm:space-y-4">
            {/* The header already shows the logo, so here the tagline itself is the headline. */}
            <h1 className="max-w-xl text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.025em] text-tone-white sm:text-6xl">
              {copy.hero.headline.slice(0, copy.hero.headline.indexOf("Dreddi"))}
              <span className="whitespace-nowrap">
                <span className="text-accent-300">Dreddi</span>
                {copy.hero.headline.slice(copy.hero.headline.indexOf("Dreddi") + "Dreddi".length)}
              </span>
            </h1>
            <p className="max-w-2xl text-base leading-tight text-tone-300 sm:max-w-xl sm:text-[1.03rem]">
              {renderMultiline(copy.hero.description)}
            </p>
            <LocalizedLink
              href="/why"
              className="inline-flex text-sm font-medium text-tone-300/80 transition-colors hover:text-accent-200"
            >
              {copy.hero.whyLink}
            </LocalizedLink>
          </div>

          {!showAuthenticatedCta ? (
            <div className="order-3 flex w-full flex-col gap-3 md:order-4 md:w-auto md:flex-row md:items-center">
              {/* A guest fills the promise first and signs in when creating it. */}
              <LocalizedLink
                href="/promises/new"
                className="h-12 w-full rounded-xl bg-emerald-400 px-6 py-3 text-center text-base font-semibold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:translate-y-[-2px] hover:shadow-accent-400/50 md:h-auto md:w-auto"
              >
                {copy.cta.getStarted}
              </LocalizedLink>
              <LocalizedLink
                href="/u"
                className="h-12 w-full rounded-xl border border-tone-white/15 px-6 py-3 text-center text-base font-semibold text-tone-white transition hover:border-accent-300/50 hover:text-accent-200 md:h-auto md:w-auto"
              >
                {copy.cta.publicProfiles}
              </LocalizedLink>
            </div>
          ) : (
            <div className="order-3 flex w-full flex-col gap-3 md:order-4 md:w-auto md:flex-row md:items-center">
              <LocalizedLink
                href="/promises/new"
                className="h-12 w-full rounded-xl bg-emerald-400 px-6 py-3 text-center text-base font-semibold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:translate-y-[-2px] hover:shadow-accent-400/50 md:h-auto md:w-auto"
              >
                {copy.cta.createPromise}
              </LocalizedLink>
              <LocalizedLink
                href="/promises"
                className="h-12 w-full rounded-xl border border-tone-white/15 px-6 py-3 text-center text-base font-semibold text-tone-white transition hover:border-accent-300/50 hover:text-accent-200 md:h-auto md:w-auto"
              >
                {copy.cta.reviewDeals}
              </LocalizedLink>
            </div>
          )}

        </div>

        <div className="w-full min-w-0 md:w-[32rem] md:flex-none lg:w-[34rem]">
          {renderPromisesCard(false)}
        </div>
      </div>

      {showMemberMobile ? (
        <div className={`relative mx-auto flex w-full flex-col gap-6 px-4 pb-16 pt-6 sm:px-6 md:hidden ${memberMobileCls}`}>
          {renderPromisesCard(true)}
          <DecideEntry stacked />
          {/* The footer leaves the social links out on the home page, so they stay here for everyone. */}
          <SocialLinks label={copy.hero.socialLabel} />
        </div>
      ) : null}

      <div className={`relative mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 ${guestMobileBlockCls}`}>
        {/* For visitors who came straight to the site: the reels show the use cases best. Under the
            hero, which keeps only what Dreddi is and the two buttons. */}
        <SocialLinks label={copy.hero.socialLabel} className="mb-10" />
        <DecideEntry />
      </div>
    </main>
  );
}
