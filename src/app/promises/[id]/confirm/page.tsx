"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { requireSupabase } from "@/lib/supabaseClient";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";
import { localizeLoginPath, localizePath } from "@/lib/i18n/routing";
import { PromiseStatus, isPromiseStatus } from "@/lib/promiseStatus";
import { formatDueDate } from "@/lib/formatDueDate";
import { resolveCounterpartyId, resolveExecutorId } from "@/lib/promiseParticipants";
import { isPromiseAccepted, InviteStatus } from "@/lib/promiseAcceptance";
import { getPromiseLabels } from "@/lib/promiseLabels";
import { StatusPill, StatusPillTone } from "@/app/components/ui/StatusPill";

type PromiseRow = {
  id: string;
  title: string;
  details: string | null;
  due_at: string | null;
  completed_at: string | null;
  status: PromiseStatus;
  creator_id: string;
  creator_display_name: string | null;
  counterparty_id: string | null;
  promisor_id: string | null;
  promisee_id: string | null;
  disputed_code: string | null;
  dispute_reason: string | null;
  invite_status: InviteStatus | null;
  accepted_at: string | null;
  declined_at: string | null;
  ignored_at: string | null;
  expires_at: string | null;
  cancelled_at: string | null;
  executor_display_name: string | null;
  activated_without_counterparty: boolean;
};

const DISPUTE_OPTIONS = ["not_completed", "partial", "late", "other"] as const;
const DISPUTE_LABEL_CODES = [...DISPUTE_OPTIONS, "not_delivered"] as const;

export default function ConfirmPromisePage() {
  const t = useT();
  const locale = useLocale();
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [promise, setPromise] = useState<PromiseRow | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<"confirm" | "dispute" | null>(null);
  const [showDispute, setShowDispute] = useState(false);
  const [disputeCode, setDisputeCode] = useState<(typeof DISPUTE_OPTIONS)[number]>(
    DISPUTE_OPTIONS[0]
  );
  const [disputeReason, setDisputeReason] = useState("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  // Past the deadline the confirming side says whether it was done on time: people mark it done later.
  const [onTime, setOnTime] = useState(true);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const disputeButtonRef = useRef<HTMLButtonElement | null>(null);

  const supabaseErrorMessage = (err: unknown) =>
    err instanceof Error ? err.message : "Authentication is unavailable in this preview.";
  const promiseLabels = useMemo(() => getPromiseLabels(t), [t]);

  const formatDate = (value: string | null) =>
    formatDueDate(value, locale, { includeYear: true, includeTime: true }) ??
    t("promises.confirm.noDeadline");

  const disputeOptions = useMemo(
    () =>
      DISPUTE_OPTIONS.map((code) => ({
        code,
        label: t(`promises.disputeOptions.${code}`),
      })),
    [t]
  );

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!params?.id) return;
      setLoading(true);
      setError(null);

      let supabase;
      try {
        supabase = requireSupabase();
      } catch (err) {
        setError(supabaseErrorMessage(err));
        setLoading(false);
        return;
      }

      const { data } = await supabase.auth.getSession();
      const action = searchParams?.get("action");
      const actionSuffix = action === "confirm" || action === "dispute" ? `?action=${action}` : "";
      if (!data.session) {
        const nextPath = localizePath(`/promises/${params.id}/confirm${actionSuffix}`, locale);
        router.push(localizeLoginPath(nextPath, locale));
        return;
      }
      setUserId(data.session.user.id);

      const res = await fetch(`/api/promises/${params.id}`, {
        headers: {
          Authorization: `Bearer ${data.session.access_token}`,
        },
      });

      if (!mounted) return;

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(
          body.error ??
            t("promises.confirm.errors.loadFailed", {
              entityLower: promiseLabels.entityLower,
            })
        );
        setLoading(false);
        return;
      }

      const body = await res.json();
      if (!isPromiseStatus((body as { status?: unknown }).status)) {
        setError(t("promises.confirm.errors.unsupportedStatus", { entity: promiseLabels.entity }));
        setLoading(false);
        return;
      }

      setPromise({ ...(body as PromiseRow), status: body.status as PromiseStatus });
      setLoading(false);
    }

    load();
    return () => {
      mounted = false;
    };
  }, [locale, params?.id, router, searchParams]);

  function statusNote(status: PromiseStatus) {
    if (status === "confirmed") return t("promises.confirm.statusNote.confirmed");
    if (status === "disputed") return t("promises.confirm.statusNote.disputed");
    if (status === "active") return t("promises.confirm.statusNote.active");
    return null;
  }

  const executorId = promise ? resolveExecutorId(promise) : null;
  const counterpartyId = promise ? resolveCounterpartyId(promise) : null;
  const isExecutor = Boolean(userId && executorId && userId === executorId);
  const isCounterparty = Boolean(
    userId && counterpartyId && userId === counterpartyId && !isExecutor
  );
  const isWatchdogCreator = Boolean(
    promise?.activated_without_counterparty &&
      !promise?.counterparty_id &&
      userId &&
      promise?.creator_id === userId
  );
  const canReview = Boolean(
    promise &&
      (promise.status === "completed_by_promisor" ||
        (promise.status === "active" && !promise.completed_at)) &&
      (isCounterparty || isWatchdogCreator) &&
      isPromiseAccepted(promise)
  );

  useEffect(() => {
    const action = searchParams?.get("action");
    if (!canReview || (action !== "confirm" && action !== "dispute")) return;

    if (action === "confirm") {
      confirmButtonRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      confirmButtonRef.current?.focus();
      return;
    }

    setShowDispute(true);
    setTimeout(() => {
      disputeButtonRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      disputeButtonRef.current?.focus();
    }, 0);
  }, [canReview, searchParams]);

  async function postAction(path: string, payload?: Record<string, unknown>) {
    if (!promise) return;
    const supabase = requireSupabase();
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      const nextPath = localizePath(`/promises/${promise.id}/confirm`, locale);
      router.push(localizeLoginPath(nextPath, locale));
      return;
    }

    const res = await fetch(path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${data.session.access_token}`,
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      if (body?.error_code === "condition_not_met") {
        throw new Error(t("promises.confirm.errors.conditionNotMet"));
      }
      throw new Error(body.error ?? t("promises.confirm.errors.actionFailed"));
    }
  }

  async function onConfirm() {
    if (!promise) return;
    setActionBusy("confirm");
    setError(null);
    try {
      await postAction(`/api/promises/${promise.id}/confirm`, askOnTime ? { onTime } : undefined);
      setSuccessMessage(t("promises.confirm.success.confirmed", { entity: promiseLabels.entity }));
      setTimeout(() => router.push(localizePath("/promises", locale)), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("promises.confirm.errors.confirmFailed"));
    } finally {
      setActionBusy(null);
    }
  }

  async function onDispute() {
    if (!promise) return;
    setActionBusy("dispute");
    setError(null);
    const trimmedReason = disputeReason.trim();
    try {
      await postAction(`/api/promises/${promise.id}/dispute`, {
        code: disputeCode,
        reason: trimmedReason,
      });
      setSuccessMessage(t("promises.confirm.success.disputed"));
      setTimeout(() => router.push(localizePath("/promises", locale)), 1200);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("promises.confirm.errors.disputeFailed"));
    } finally {
      setActionBusy(null);
      setShowDispute(false);
    }
  }

  const disputeDisabled = disputeReason.trim().length < 4;

  // Asked only when it is open: past the deadline and not marked done before it.
  const askOnTime = Boolean(
    promise?.due_at &&
      Date.now() > new Date(promise.due_at).getTime() &&
      !(promise.completed_at && new Date(promise.completed_at).getTime() <= new Date(promise.due_at).getTime())
  );

  const disputeLabel = useMemo(() => {
    if (!promise?.disputed_code) return promise?.disputed_code;
    const known = DISPUTE_LABEL_CODES.includes(
      promise.disputed_code as (typeof DISPUTE_LABEL_CODES)[number]
    );
    return known ? t(`promises.disputeOptions.${promise.disputed_code}`) : promise.disputed_code;
  }, [promise?.disputed_code, t]);

  const statusLabelMap: Record<PromiseStatus, string> = {
    active: t("promises.status.active"),
    completed_by_promisor: t("promises.status.pendingConfirmation"),
    confirmed: t("promises.status.confirmed"),
    disputed: t("promises.status.disputed"),
    declined: t("promises.inviteStatus.declined"),
  };
  const statusToneMap: Record<PromiseStatus, StatusPillTone> = {
    active: "neutral",
    completed_by_promisor: "attention",
    confirmed: "success",
    disputed: "danger",
    declined: "danger",
  };
  const statusIconMap: Record<PromiseStatus, "check" | "clock" | "warning"> = {
    active: "clock",
    completed_by_promisor: "warning",
    confirmed: "check",
    disputed: "warning",
    declined: "warning",
  };
  const actionNote = promise ? statusNote(promise.status) : null;

  return (
    <main className="relative min-h-screen py-12">
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_20%_30%,rgba(74,222,128,0.08),transparent_30%),radial-gradient(circle_at_80%_10%,rgba(74,144,226,0.08),transparent_28%)]"
        aria-hidden
      />

      <div className="relative mx-auto flex w-full max-w-3xl flex-col gap-6 px-6">
        <div className="flex items-center justify-end text-sm text-accent-100/80">
          <span className="rounded-full border border-accent-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-accent-100">
            {t("promises.confirm.badge")}
          </span>
        </div>

        <div className="rounded-3xl border border-tone-white/10 bg-tone-black/50 p-6 shadow-2xl shadow-tone-black/40 backdrop-blur">
          {loading ? (
            <div className="space-y-3">
              <div className="h-6 w-1/3 animate-pulse rounded bg-tone-white/10" />
              <div className="h-12 animate-pulse rounded-xl bg-tone-white/5" />
              <div className="h-20 animate-pulse rounded-xl bg-tone-white/5" />
            </div>
          ) : error ? (
            <div className="rounded-xl border border-danger-500/30 bg-red-500/10 p-4 text-danger-100">{error}</div>
          ) : !promise ? (
            <div className="text-tone-200">
              {t("promises.confirm.notFound", { entity: promiseLabels.entity })}
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.2em] text-accent-200">
                    {t("promises.confirm.promiseLabel", { entity: promiseLabels.entity })}
                  </p>
                  <h1 className="text-3xl font-semibold text-tone-white sm:text-4xl">{promise.title}</h1>
                  <p className="text-sm text-tone-300">
                    {t("promises.confirm.dueLabel")}: {formatDate(promise.due_at)}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2 text-sm text-tone-200">
                  <StatusPill
                    label={statusLabelMap[promise.status]}
                    tone={statusToneMap[promise.status] ?? "neutral"}
                    icon={statusIconMap[promise.status] ?? "clock"}
                  />
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-tone-white/5 bg-tone-white/5 p-4">
                <div className="flex flex-wrap gap-x-8 gap-y-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.15em] text-tone-400">{promiseLabels.creatorLabel}</p>
                    <p className="mt-1.5 text-sm text-tone-200">{promise.creator_display_name ?? promise.creator_id.slice(0, 8)}</p>
                  </div>
                  {executorId && (
                    <div>
                      <p className="text-xs uppercase tracking-[0.15em] text-tone-400">{promiseLabels.executorRole}</p>
                      <p className="mt-1.5 text-sm text-tone-200">{promise.executor_display_name ?? executorId.slice(0, 8)}</p>
                    </div>
                  )}
                </div>
              </div>

              {promise.details && (
                <div className="mt-4 rounded-2xl border border-tone-white/5 bg-tone-white/5 p-4 text-sm text-tone-200">
                  <p className="text-xs uppercase tracking-[0.15em] text-tone-400">
                    {t("promises.confirm.detailsLabel")}
                  </p>
                  <div className="mt-1.5 whitespace-pre-wrap">{promise.details}</div>
                </div>
              )}

              {promise.status === "disputed" && (
                <div className="mt-4 rounded-2xl border border-warn-400/30 bg-amber-500/10 p-4 text-sm text-warn-50">
                  <p className="font-semibold">{t("promises.confirm.alreadyDisputed")}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-warn-200">
                    {t("promises.confirm.reasonLabel")}
                  </p>
                  <p className="mt-1">{disputeLabel}</p>
                  {promise.dispute_reason && (
                    <p className="mt-1 text-warn-100/80">{promise.dispute_reason}</p>
                  )}
                </div>
              )}

              {successMessage && (
                <div className="mt-4 rounded-2xl border border-accent-400/30 bg-emerald-500/10 p-4 text-sm text-accent-50">
                  {successMessage}
                </div>
              )}

              {canReview && askOnTime && (
                <fieldset className="mt-6 rounded-2xl border border-tone-white/10 bg-tone-white/5 p-4">
                  <legend className="sr-only">{t("promises.confirm.onTimeQuestion", { date: formatDate(promise.due_at) })}</legend>
                  <p className="text-sm font-semibold text-tone-white" aria-hidden>
                    {t("promises.confirm.onTimeQuestion", { date: formatDate(promise.due_at) })}
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    {([true, false] as const).map((value) => (
                      <label
                        key={String(value)}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                          onTime === value
                            ? "border-accent-300/60 bg-emerald-400/10 font-semibold text-tone-white"
                            : "border-tone-white/10 text-tone-200 hover:border-tone-white/20"
                        }`}
                      >
                        <input
                          type="radio"
                          name="on-time"
                          className="accent-emerald-500"
                          checked={onTime === value}
                          onChange={() => setOnTime(value)}
                        />
                        {value ? t("promises.confirm.onTimeYes") : t("promises.confirm.onTimeNo")}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-tone-400">{t("promises.confirm.onTimeHint")}</p>
                </fieldset>
              )}

              {canReview ? (
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button
                    ref={confirmButtonRef}
                    type="button"
                    onClick={onConfirm}
                    disabled={actionBusy !== null}
                    className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-emerald-400 w-full px-4 py-3 sm:w-auto sm:py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:translate-y-[-1px] hover:shadow-accent-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none disabled:hover:translate-y-0 disabled:hover:shadow-none"
                  >
                    {actionBusy === "confirm" ? t("promises.confirm.confirming") : t("promises.confirm.confirm")}
                  </button>

                  <button
                    ref={disputeButtonRef}
                    type="button"
                    onClick={() => setShowDispute(true)}
                    disabled={actionBusy !== null}
                    className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-danger-400/40 bg-red-500/10 w-full px-4 py-3 sm:w-auto sm:py-2 text-sm font-semibold text-danger-100 shadow-lg shadow-danger-900/30 transition hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-tone-950 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none disabled:hover:bg-red-500/10"
                  >
                    {actionBusy === "dispute" ? t("promises.confirm.sending") : t("promises.confirm.dispute")}
                  </button>
                </div>
              ) : (
                actionNote && (
                  <div className="mt-6 rounded-xl border border-tone-white/10 bg-tone-white/5 p-4 text-sm text-tone-200">
                    {actionNote}
                  </div>
                )
              )}
            </>
          )}
        </div>

        {showDispute && promise && (
          <div className="fixed inset-0 z-20 flex items-center justify-center bg-tone-black/70 px-4 py-8">
            <div className="relative w-full max-w-lg rounded-2xl border border-tone-white/10 bg-ntone-950/95 p-6 shadow-2xl shadow-tone-black/50">
              <button
                type="button"
                onClick={() => setShowDispute(false)}
                className="absolute right-4 top-4 cursor-pointer text-tone-400 hover:text-tone-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tone-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-ntone-950"
              >
                ✕
              </button>

              <div className="space-y-1">
                <p className="text-xs uppercase tracking-[0.2em] text-warn-200">
                  {t("promises.confirm.disputeBadge")}
                </p>
                <h2 className="text-xl font-semibold text-tone-white">{t("promises.confirm.disputeTitle")}</h2>
                <p className="text-sm text-tone-300">{t("promises.confirm.disputeSubtitle")}</p>
              </div>

              <div className="mt-4 space-y-3">
                {disputeOptions.map((opt) => (
                  <label
                    key={opt.code}
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-tone-white/5 bg-tone-white/5 px-3 py-2 text-sm text-tone-100 hover:border-accent-300/30"
                  >
                    <input
                      type="radio"
                      name="dispute"
                      value={opt.code}
                      checked={disputeCode === opt.code}
                      onChange={() => setDisputeCode(opt.code)}
                      className="h-4 w-4 cursor-pointer accent-emerald-400"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <div className="mt-4">
                <label className="text-xs uppercase tracking-[0.14em] text-tone-400">
                  {t("promises.confirm.disputeExplanationLabel")}
                </label>
                <textarea
                  rows={3}
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-tone-white/10 bg-tone-black/60 px-3 py-2 text-sm text-tone-white focus:border-accent-400 focus:outline-none"
                  placeholder={t("promises.confirm.disputePlaceholder")}
                />
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onDispute}
                  disabled={actionBusy !== null || disputeDisabled}
                  className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-warn-500/25 transition hover:translate-y-[-1px] hover:shadow-warn-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warn-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-ntone-950 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none disabled:hover:translate-y-0 disabled:hover:shadow-none"
                >
                  {actionBusy === "dispute" ? t("promises.confirm.submitting") : t("promises.confirm.submitDispute")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDispute(false)}
                  className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-tone-white/10 bg-tone-white/5 px-4 py-2 text-sm font-semibold text-tone-100 transition hover:bg-tone-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tone-white/15 focus-visible:ring-offset-2 focus-visible:ring-offset-ntone-950"
                >
                  {t("promises.confirm.cancel")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
