"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { requireSupabase } from "@/lib/supabaseClient";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizeLoginPath, localizePath } from "@/lib/i18n/routing";
import { stripTrailingPeriod } from "@/lib/text";
import { normalizeNotificationType } from "@/lib/notifications/types";
import { emitNotificationCountDelta } from "@/lib/notifications/clientSync";

type NotificationRow = {
  id: string;
  title: string;
  body: string;
  cta_label: string | null;
  cta_url: string | null;
  created_at: string;
  read_at: string | null;
  priority: string;
  type: string | null;
  promise_id: string | null;
  // Which promise it is about; null when the reader can't see it (RLS) or it is about a dispute.
  promise?: { title: string | null } | null;
};

const ROW_FIELDS = "id,type,title,body,cta_label,cta_url,created_at,read_at,priority,promise_id,promise:promises(title)";

export default function NotificationsClient() {
  const t = useT();
  const locale = useLocale();
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const pageSize = 12;

  useEffect(() => {
    let active = true;
    let channel: ReturnType<SupabaseClient["channel"]> | null = null;
    let pollId: ReturnType<typeof setInterval> | null = null;

    const loadNotifications = async (pageIndex: number, replace = false) => {
      const isInitial = pageIndex === 0 && replace;

      if (isInitial) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError(null);

      let supabase;
      try {
        supabase = requireSupabase();
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : t("notifications.errors.unavailable"));
        setLoading(false);
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      if (!session) {
        const nextPath = localizePath("/notifications", locale);
        window.location.href = localizeLoginPath(nextPath, locale);
        return;
      }

      const from = pageIndex * pageSize;
      const to = from + pageSize - 1;
      const { data, error } = await supabase
        .from("notifications")
        .select(ROW_FIELDS)
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (!active) return;

      if (error) {
        setError(error.message);
      } else {
        const payload = (data ?? []) as unknown as NotificationRow[];
        setRows((prev) => (replace ? payload : [...prev, ...payload]));
        setHasMore(payload.length === pageSize);
        setPage(pageIndex);
      }

      if (isInitial) {
        setLoading(false);
      } else {
        setLoadingMore(false);
      }
    };

    const subscribeToNotifications = (supabase: SupabaseClient, userId: string) => {
      channel = supabase
        .channel(`notifications-feed-${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const next = payload.new as NotificationRow;
            setRows((prev) => {
              if (prev.some((row) => row.id === next.id)) return prev;
              return [next, ...prev];
            });
            // A live row comes without the joined promise: its title is read on its own.
            if (!next.promise_id) return;
            void supabase
              .from("promises")
              .select("title")
              .eq("id", next.promise_id)
              .maybeSingle<{ title: string | null }>()
              .then(({ data: promise }) => {
                if (active && promise) setRows((prev) => prev.map((row) => (row.id === next.id ? { ...row, promise } : row)));
              });
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const next = payload.new as NotificationRow;
            setRows((prev) =>
              prev.map((row) => (row.id === next.id ? { ...row, read_at: next.read_at } : row))
            );
          }
        )
        .subscribe();
    };

    const init = async () => {
      let supabase;
      try {
        supabase = requireSupabase();
      } catch {
        setError(t("notifications.errors.unavailable"));
        setLoading(false);
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      if (!session) {
        const nextPath = localizePath("/notifications", locale);
        window.location.href = localizeLoginPath(nextPath, locale);
        return;
      }

      void loadNotifications(0, true);
      subscribeToNotifications(supabase, session.user.id);

      const runPoll = () => {
        if (document.visibilityState !== "visible") return;
        void loadNotifications(0, true);
      };

      const onVisibilityChange = () => {
        if (document.visibilityState === "visible") {
          void loadNotifications(0, true);
        }
      };

      window.addEventListener("visibilitychange", onVisibilityChange);
      pollId = setInterval(runPoll, 30000);

      return () => {
        window.removeEventListener("visibilitychange", onVisibilityChange);
      };
    };

    let disposeInit: (() => void) | undefined;

    void (async () => {
      disposeInit = await init();
    })();

    return () => {
      active = false;
      disposeInit?.();
      if (channel) {
        try {
          const supabase = requireSupabase();
          void supabase.removeChannel(channel);
        } catch {
          // ignore
        }
      }
      if (pollId) {
        clearInterval(pollId);
      }
    };
  }, [locale, pageSize, t]);

  const loadMore = () => {
    if (loadingMore || !hasMore) return;
    void (async () => {
      setLoadingMore(true);
      setError(null);

      let supabase;
      try {
        supabase = requireSupabase();
      } catch (err) {
        setError(err instanceof Error ? err.message : t("notifications.errors.unavailable"));
        setLoadingMore(false);
        return;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      if (!session) {
        const nextPath = localizePath("/notifications", locale);
        window.location.href = localizeLoginPath(nextPath, locale);
        return;
      }

      const nextPage = page + 1;
      const from = nextPage * pageSize;
      const to = from + pageSize - 1;

      const { data, error } = await supabase
        .from("notifications")
        .select(ROW_FIELDS)
        .eq("user_id", session.user.id)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        setError(error.message);
      } else {
        const payload = (data ?? []) as unknown as NotificationRow[];
        setRows((prev) => [...prev, ...payload]);
        setHasMore(payload.length === pageSize);
        setPage(nextPage);
      }

      setLoadingMore(false);
    })();
  };

  const markAsRead = async (id: string) => {
    const target = rows.find((row) => row.id === id);
    if (!target || target.read_at) return;

    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, read_at: new Date().toISOString() } : row))
    );
    emitNotificationCountDelta(-1);

    try {
      const supabase = requireSupabase();
      await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    } catch {
      // ignore client errors; the UI has already been updated optimistically
    }
  };

  const markAllAsRead = async () => {
    if (markingAll) return;
    const unreadCount = rows.filter((row) => !row.read_at).length;
    if (!unreadCount) return;

    const timestamp = new Date().toISOString();
    setMarkingAll(true);
    setRows((prev) =>
      prev.map((row) => (row.read_at ? row : { ...row, read_at: timestamp }))
    );
    emitNotificationCountDelta(-unreadCount);

    try {
      const supabase = requireSupabase();
      await supabase.from("notifications").update({ read_at: timestamp }).is("read_at", null);
    } catch {
      // ignore client errors; the UI has already been updated optimistically
    } finally {
      setMarkingAll(false);
    }
  };

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));

  const resolveLocalized = (key: string, fallback?: string | null) => {
    const resolved = t(key);
    if (resolved.startsWith("⟦missing:")) {
      return fallback ?? "";
    }
    return resolved;
  };

  const resolveTypeKey = (value?: string | null) => {
    if (!value) return null;
    const normalized = normalizeNotificationType(value as never);
    return `notifications.types.${normalized}`;
  };

  const hasUnread = rows.some((row) => !row.read_at);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-tone-white">
            {t("notifications.header.title")}
          </h1>
          <p className="mt-2 text-sm text-tone-300">
            {t("notifications.header.subtitle")}
          </p>
        </div>
        {hasUnread && (
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={markingAll}
            className="min-h-12 w-full cursor-pointer rounded-xl border border-tone-white/10 px-4 py-2 text-xs font-semibold text-tone-100 transition hover:border-accent-300/40 hover:text-accent-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 sm:min-h-0 sm:w-auto sm:rounded-full"
          >
            {t("notifications.markAllRead")}
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-sm text-tone-300">{t("notifications.loading")}</div>
      ) : error ? (
        <div className="rounded-2xl border border-danger-500/30 bg-red-500/10 px-4 py-3 text-sm text-danger-200">
          {error}
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-tone-white/10 bg-[var(--surface-card)] px-4 py-6 text-center text-sm text-tone-300">
          {t("notifications.empty")}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2 divide-y divide-tone-white/10">
            {rows.map((row) => {
              const unread = !row.read_at;
              const ctaUrl = row.cta_url ?? "/promises";
              const typeKey = resolveTypeKey(row.type);
              const title = typeKey
                ? resolveLocalized(`${typeKey}.title`, row.title)
                : row.title;
              // What happened first, then which promise: in one line only the promise's name gets cut.
              const promiseTitle = row.promise?.title?.trim();
              const heading = promiseTitle ? `${stripTrailingPeriod(title)} · ${promiseTitle}` : stripTrailingPeriod(title);
              const description = typeKey
                ? resolveLocalized(`${typeKey}.description`, row.body)
                : row.body;
              const ctaLabel = typeKey
                ? resolveLocalized(`${typeKey}.cta`, row.cta_label)
                : row.cta_label ?? "";
              return (
                <div
                  key={row.id}
                  className={`rounded-2xl border px-4 py-4 transition min-h-14 ${
                    unread
                      ? "border-accent-400/40 bg-emerald-500/10"
                      : "border-tone-white/10 bg-[var(--surface-card)]"
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                          unread ? "bg-emerald-300" : "bg-transparent"
                        }`}
                        aria-hidden
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="truncate text-sm font-semibold text-tone-white" title={heading}>
                          {heading}
                        </div>
                        <p className="truncate text-sm text-tone-200" title={stripTrailingPeriod(description)}>
                          {stripTrailingPeriod(description)}
                        </p>
                        <div className="text-xs text-tone-400">
                          {formatDate(row.created_at)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-3 sm:items-end">
                      {ctaLabel && (
                        <LocalizedLink
                          href={ctaUrl}
                          onClick={() => unread && void markAsRead(row.id)}
                          className="flex min-h-12 w-full items-center justify-center cursor-pointer rounded-xl border border-tone-white/10 px-3 py-2 text-center text-xs font-semibold text-tone-100 transition hover:border-accent-300/40 hover:text-accent-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 sm:inline-flex sm:min-h-0 sm:w-auto sm:rounded-full"
                        >
                          {ctaLabel}
                        </LocalizedLink>
                      )}
                      {unread && (
                        <button
                          type="button"
                          onClick={() => void markAsRead(row.id)}
                          className="inline-flex min-h-12 w-full items-center justify-center cursor-pointer rounded-xl border border-transparent px-3 py-2 text-center text-xs text-accent-200 transition hover:text-accent-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 sm:min-h-0 sm:w-auto sm:rounded-none"
                        >
                          {t("notifications.markRead")}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="min-h-12 w-full cursor-pointer rounded-xl border border-tone-white/10 px-4 py-2 text-xs font-semibold text-tone-100 transition hover:border-accent-300/40 hover:text-accent-100 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 sm:min-h-0 sm:w-auto sm:rounded-full"
              >
                {loadingMore ? t("notifications.loading") : t("notifications.loadMore")}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
