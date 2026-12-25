"use client";

import { LocalizedLink } from "@/app/components/LocalizedLink";
import { userError } from "@/lib/userError";
import { useEffect, useMemo, useState } from "react";
import { Check, Flag } from "lucide-react";
import { Tooltip } from "@/app/components/ui/Tooltip";
import { supabaseOptional as supabase } from "@/lib/supabaseClient";
import { useT } from "@/lib/i18n/I18nProvider";
import { publicProfileDirectorySelect } from "@/lib/publicProfileQueries";
import { getPublicProfileIdentity } from "@/lib/publicProfileIdentity";
import { usePlanBadges } from "@/lib/planBadges";
import { PlanBadge, planRingClass } from "@/app/components/PlanBadge";

type PublicProfileDirectoryRow = {
  handle: string;
  display_name: string | null;
  avatar_url: string | null;
  profile_tags: string[] | null;
  reputation_score: number | null;
  confirmed_count: number | null;
  completed_count: number | null;
  disputed_count: number | null;
  unique_counterparties_count: number | null;
  deals_with_due_date_count: number | null;
  on_time_completion_count: number | null;
  reputation_age_days: number | null;
};

export default function PublicProfilesDirectoryPage() {
  const t = useT();
  const pageSize = 12;
  const [profiles, setProfiles] = useState<PublicProfileDirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);

    return () => {
      window.clearTimeout(handle);
    };
  }, [searchTerm]);

  const applySearchFilters = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    query: any,
    normalizedSearch: string
  ) => {
    // Strip characters that would break the PostgREST filter syntax.
    const term = normalizedSearch.replace(/[,()]/g, " ").trim();
    if (!term) return query;

    const searchPattern = `%${term}%`;
    // Handles never contain "@", so an address-shaped query only matches handles.
    // Names that look like emails are excluded so addresses cannot be probed.
    if (term.includes("@")) {
      return query.ilike("handle", searchPattern);
    }

    return query.or(
      [
        `handle.ilike.${searchPattern}`,
        `and(display_name.ilike.${searchPattern},display_name.not.ilike.%@%)`,
      ].join(",")
    );
  };

  useEffect(() => {
    let active = true;

    const loadProfiles = async () => {
      if (!supabase) {
        setError(t("publicDirectory.errors.supabase"));
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      setLoadMoreError(null);
      setHasMore(true);

      const normalizedSearch = debouncedSearch.startsWith("@")
        ? debouncedSearch.slice(1)
        : debouncedSearch;
      let query = supabase
        .from("public_profile_stats")
        .select(publicProfileDirectorySelect)
        .order("confirmed_count", { ascending: false })
        .order("handle", { ascending: true });

      query = applySearchFilters(query, normalizedSearch);

      const { data, error: listError } = await query.range(0, pageSize);

      if (!active) return;

      if (listError) {
        setError(userError(listError, t("common.errors.generic")));
        setProfiles([]);
        setHasMore(false);
      } else {
        const nextProfiles = (data ?? []) as PublicProfileDirectoryRow[];
        const nextHasMore = nextProfiles.length > pageSize;
        setProfiles(nextHasMore ? nextProfiles.slice(0, pageSize) : nextProfiles);
        setHasMore(nextHasMore);
      }

      setLoading(false);
    };

    void loadProfiles();

    return () => {
      active = false;
    };
  }, [debouncedSearch, pageSize, t]);

  const loadMore = async () => {
    if (!supabase) {
      setLoadMoreError(t("publicDirectory.errors.supabase"));
      return;
    }

    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    setLoadMoreError(null);

    const startIndex = profiles.length;
    const normalizedSearch = debouncedSearch.startsWith("@")
      ? debouncedSearch.slice(1)
      : debouncedSearch;
    let query = supabase
      .from("public_profile_stats")
      .select(publicProfileDirectorySelect)
      .order("confirmed_count", { ascending: false })
      .order("handle", { ascending: true });

    query = applySearchFilters(query, normalizedSearch);

    const { data, error: listError } = await query.range(startIndex, startIndex + pageSize);

    if (listError) {
      setLoadMoreError(userError(listError, t("common.errors.generic")));
      setLoadingMore(false);
      return;
    }

    const nextProfiles = (data ?? []) as PublicProfileDirectoryRow[];
    const nextHasMore = nextProfiles.length > pageSize;
    setProfiles((prev) => [
      ...prev,
      ...(nextHasMore ? nextProfiles.slice(0, pageSize) : nextProfiles),
    ]);
    setHasMore(nextHasMore);
    setLoadingMore(false);
  };

  const badges = usePlanBadges(profiles.map((profile) => profile.handle));
  const cards = useMemo(
    () =>
      profiles.map((profile) => {
        const { title, subtitle } = getPublicProfileIdentity({
          displayName: profile.display_name,
          handle: profile.handle,
        });
        const avatarLabel = (title || profile.handle).replace(/^@/, "");
        const confirmedCount = profile.confirmed_count ?? 0;
        const disputedCount = profile.disputed_count ?? 0;
        const reputationScore = profile.reputation_score ?? 50;

        return (
          // Compact, so three fit side by side on a wide screen: the numbers carry their meaning in tooltips.
          <LocalizedLink
            key={profile.handle}
            href={`/u/${encodeURIComponent(profile.handle)}?from=profiles`}
            className="group flex w-full min-w-0 items-center gap-3 rounded-2xl border border-tone-white/10 bg-[var(--surface-card)] p-3.5 transition hover:border-accent-300/40 hover:bg-emerald-500/5"
          >
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-tone-white/10 ${planRingClass(badges[profile.handle])}`}>
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt={title} className="h-full w-full object-cover" />
              ) : (
                <span className="text-base font-semibold text-tone-white/80">
                  {avatarLabel.slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-semibold text-tone-white">{title}</span>
                {badges[profile.handle] && <PlanBadge plan={badges[profile.handle]} />}
              </div>
              {subtitle && <div className="truncate text-xs text-tone-white/55">{subtitle}</div>}
              <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                <Tooltip label={t("publicProfile.confirmed")} placement="top">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                      confirmedCount > 0 ? "bg-emerald-400/10 text-accent-100" : "bg-tone-white/5 text-tone-white/45"
                    }`}
                  >
                    <Check className="h-3 w-3" aria-hidden />
                    <span className="sr-only">{t("publicProfile.confirmed")}: </span>
                    {confirmedCount}
                  </span>
                </Tooltip>
                <Tooltip label={t("publicProfile.disputed")} placement="top">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                      // Coloured only when there is something to count: rows of coloured zeros were just noise.
                      disputedCount > 0 ? "bg-red-500/10 text-danger-200" : "bg-tone-white/5 text-tone-white/45"
                    }`}
                  >
                    <Flag className="h-3 w-3" aria-hidden />
                    <span className="sr-only">{t("publicProfile.disputed")}: </span>
                    {disputedCount}
                  </span>
                </Tooltip>
              </div>
            </div>
            <Tooltip label={t("publicProfile.reputationScore")} placement="top" className="shrink-0">
              <span className="rounded-full border border-tone-white/15 bg-tone-white/10 px-2.5 py-1 text-sm font-semibold text-tone-white">
                <span className="sr-only">{t("publicProfile.reputationScore")}: </span>
                {reputationScore}
              </span>
            </Tooltip>
          </LocalizedLink>
        );
      }),
    [profiles, badges, t]
  );

  const showLoadMoreButton = hasMore;

  return (
    <main className="min-h-screen overflow-x-hidden bg-[var(--surface-page)] text-tone-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold">{t("publicDirectory.title")}</h1>
            <p className="text-sm text-tone-300">{t("publicDirectory.subtitle")}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="public-profile-search" className="sr-only">
            {t("publicDirectory.searchLabel")}
          </label>
          <div className="relative">
            <input
              id="public-profile-search"
              type="search"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
              }}
              placeholder={t("publicDirectory.searchPlaceholder")}
              className="public-profile-search w-full rounded-2xl border border-tone-white/10 bg-[var(--surface-card)] px-4 py-3 pr-12 text-sm text-tone-white placeholder:text-tone-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-popover)]"
            />
            {searchTerm ? (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center justify-center rounded-full p-1.5 text-tone-white/50 transition hover:bg-tone-white/10 hover:text-accent-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-popover)] cursor-pointer"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  ×
                </span>
              </button>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="rounded-3xl border border-tone-white/10 bg-[var(--surface-card)] p-10 text-center text-sm text-tone-white/70">
            {t("publicDirectory.loading")}
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-tone-white/10 bg-[var(--surface-card)] p-10 text-center text-sm text-tone-white/70">
            {error}
          </div>
        ) : profiles.length === 0 ? (
          <div className="rounded-3xl border border-tone-white/10 bg-[var(--surface-card)] p-10 text-center text-sm text-tone-white/70">
            {debouncedSearch ? t("publicDirectory.emptySearch") : t("publicDirectory.empty")}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cards}
            </div>
            <div className="flex flex-col items-center gap-2">
              {showLoadMoreButton && (
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={loadingMore || !hasMore}
                  className="min-h-12 w-full cursor-pointer rounded-xl border border-tone-white/10 px-4 py-2 text-xs font-semibold text-tone-100 transition hover:border-accent-300/40 hover:text-accent-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 sm:min-h-0 sm:w-auto sm:rounded-full"
                >
                  {loadingMore
                    ? t("publicDirectory.loadingMore")
                    : t("publicDirectory.loadMore")}
                </button>
              )}
              {loadMoreError && (
                <div className="text-xs text-tone-white/60">{loadMoreError}</div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
