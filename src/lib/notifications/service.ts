import { SupabaseClient } from "@supabase/supabase-js";
import { normalizeLocale } from "@/lib/i18n/locales";
import { getNotificationCopy } from "@/lib/notifications/copy";
import { maybeSendNotificationEmail } from "@/lib/notifications/email";
import { sendPushToUser } from "@/lib/push/send";
import { after } from "next/server";
import {
  CAP_BYPASS_NOTIFICATION_TYPES,
  DAILY_NOTIFICATION_CAP,
  isDailyCapExceeded,
  isPerDealCapExceeded,
} from "./policy";
import { normalizeNotificationType } from "./types";
import type {
  NotificationPriority,
  NotificationRole,
  NotificationSettings,
  NotificationType,
} from "./types";

export type NotificationRequest = {
  userId: string;
  promiseId: string | null;
  type: NotificationType;
  role?: NotificationRole;
  dedupeKey: string;
  ctaUrl: string;
  ctaLabel?: string | null;
  priority: NotificationPriority;
  title?: string;
  body?: string;
  followup?: "invite" | "completion24" | "completion72";
  delta?: number | null;
  date?: string | null;
  params?: Record<string, string>;
  // A «Хто правий?» notification points at a quick dispute instead of a promise.
  disputeId?: string | null;
  requiresDeadlineReminder?: boolean;
};

export type NotificationOutcome = {
  created: boolean;
  skippedReason?: string;
  skippedDetail?: string;
  notificationId?: string;
  emailSent?: boolean;
  emailSkippedReason?: string;
};

const defaultSettings: NotificationSettings = {
  locale: "en",
  pushEnabled: true,
  emailEnabled: true,
  deadlineRemindersEnabled: true,
};

const logNotificationSkip = (
  request: NotificationRequest,
  skippedReason: string,
  settings: NotificationSettings | null,
  extra?: { dbError?: string }
) => {
  console.info("[notifications] skipped", {
    userId: request.userId,
    promiseId: request.promiseId,
    type: normalizeNotificationType(request.type),
    dedupeKey: request.dedupeKey,
    role: request.role ?? null,
    requiresDeadlineReminder: request.requiresDeadlineReminder ?? false,
    deadlineRemindersEnabled: settings?.deadlineRemindersEnabled ?? null,
    skippedReason,
    dbError: extra?.dbError ?? null,
  });
};


export async function getUserNotificationSettings(
  admin: SupabaseClient,
  userId: string
): Promise<NotificationSettings> {
  const { data } = await admin
    .from("profiles")
    // Quiet hours columns remain in DB for backwards compatibility (deprecated in MVP).
    .select(
      "locale,push_notifications_enabled,email_notifications_enabled,deadline_reminders_enabled"
    )
    .eq("id", userId)
    .maybeSingle();

  const locale = normalizeLocale(data?.locale) ?? defaultSettings.locale;

  return {
    locale,
    pushEnabled: data?.push_notifications_enabled ?? defaultSettings.pushEnabled,
    emailEnabled: data?.email_notifications_enabled ?? defaultSettings.emailEnabled,
    deadlineRemindersEnabled:
      data?.deadline_reminders_enabled ?? defaultSettings.deadlineRemindersEnabled,
  };
}

async function countNotificationsSince(
  admin: SupabaseClient,
  userId: string,
  sinceIso: string
) {
  const { count } = await admin
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", sinceIso);

  return count ?? 0;
}

async function fetchLastDealNotificationTime(
  admin: SupabaseClient,
  userId: string,
  promiseId: string | null,
  type: NotificationType
) {
  if (!promiseId) return null;

  const { data } = await admin
    .from("notifications")
    .select("created_at")
    .eq("user_id", userId)
    .eq("promise_id", promiseId)
    .eq("type", type)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data?.created_at ? new Date(data.created_at) : null;
}

export async function createNotification(
  admin: SupabaseClient,
  request: NotificationRequest,
  now = new Date()
): Promise<NotificationOutcome> {
  const settings = await getUserNotificationSettings(admin, request.userId);

  const skip = (skippedReason: string, extra?: { dbError?: string }): NotificationOutcome => {
    logNotificationSkip(request, skippedReason, settings, extra);
    return { created: false, skippedReason, skippedDetail: extra?.dbError };
  };

  const normalizedType = normalizeNotificationType(request.type);

  const { data: existing } = await admin
    .from("notifications")
    .select("id")
    .eq("user_id", request.userId)
    .eq("dedupe_key", request.dedupeKey)
    .maybeSingle();

  if (existing?.id) {
    return skip("dedupe_key_exists");
  }

  if (request.requiresDeadlineReminder && !settings.deadlineRemindersEnabled) {
    return skip("deadline_reminders_disabled");
  }

  const lastDealNotification = await fetchLastDealNotificationTime(
    admin,
    request.userId,
    request.promiseId,
    normalizedType
  );

  if (isPerDealCapExceeded(lastDealNotification, now, request.type)) {
    return skip("rate_limited_24h");
  }

  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const count = await countNotificationsSince(admin, request.userId, cutoff);

  if (isDailyCapExceeded(count, request.type)) {
    return skip("rate_limited_24h");
  }

  const shouldSendPush = settings.pushEnabled;

  const copy = getNotificationCopy({
    locale: settings.locale,
    type: normalizedType,
    role: request.role,
    followup: request.followup,
    delta: request.delta,
    date: request.date,
    params: request.params,
  });

  const title = request.title ?? copy.title ?? "";
  const body = request.body ?? copy.body ?? "";

  const { error } = await admin.from("notifications").insert({
    user_id: request.userId,
    promise_id: request.promiseId,
    ...(request.disputeId ? { dispute_id: request.disputeId } : {}),
    type: normalizedType,
    title,
    body,
    cta_label: request.ctaLabel ?? copy.ctaLabel ?? null,
    cta_url: request.ctaUrl,
    priority: request.priority,
    delivered_at: shouldSendPush ? now.toISOString() : null,
    dedupe_key: request.dedupeKey,
  });

  if (error) {
    return skip("db_error", { dbError: error.message });
  }

  const { data: insertedNotification } = await admin
    .from("notifications")
    .select("id")
    .eq("user_id", request.userId)
    .eq("dedupe_key", request.dedupeKey)
    .maybeSingle();

  if (shouldSendPush && insertedNotification?.id) {
    // The same title and text as in the bell; a tap opens the page it is about.
    const message = { title: title || "Dreddi", body, url: request.ctaUrl, tag: request.dedupeKey };
    const push = () =>
      sendPushToUser(admin, request.userId, message).catch((error) =>
        console.error("[push] failed", { userId: request.userId, error: error instanceof Error ? error.message : String(error) })
      );
    // After the response when there is one, so the action does not wait for the phone; tests and
    // scripts run outside a request, and there it is simply awaited.
    try {
      after(push);
    } catch {
      await push();
    }
  }

  let emailSent = false;
  let emailSkippedReason: string | undefined;

  if (settings.emailEnabled && insertedNotification?.id) {
    const emailResult = await maybeSendNotificationEmail(admin, {
      eventId: insertedNotification.id,
      userId: request.userId,
      type: normalizedType,
      promiseId: request.promiseId,
      dedupeKey: request.dedupeKey,
      ctaUrl: request.ctaUrl,
      title,
      body,
      locale: settings.locale,
      ctaLabel: request.ctaLabel ?? copy.ctaLabel ?? null,
      promiseTitle: request.params?.title ?? null,
    });

    emailSent = emailResult?.sent ?? false;
    emailSkippedReason = emailResult?.skippedReason;
  }

  return {
    created: true,
    notificationId: insertedNotification?.id,
    emailSent,
    emailSkippedReason,
  };
}

export const buildDedupeKey = (parts: Array<string | number>) => parts.join(":");

export const buildCtaUrl = (promiseId: string, path?: string) => {
  if (path) return path;
  return `/promises/${promiseId}`;
};

export const mapPriorityForType = (type: NotificationType): NotificationPriority => {
  switch (normalizeNotificationType(type)) {
    case "marked_completed":
    case "completion_waiting":
      return "critical";
    case "completion_followup":
    case "dispute":
    case "disputed":
      return "high";
    case "overdue":
    case "reminder_overdue":
    case "deadline_passed":
    case "deadline_passed_3d":
    case "deadline_passed_7d":
    case "outcome_check":
    case "reminder_deadline":
    case "manual_reminder":
    case "reminder_manual":
      return "high";
    default:
      return "normal";
  }
};

export const shouldBypassDailyCap = (type: NotificationType) =>
  CAP_BYPASS_NOTIFICATION_TYPES.includes(normalizeNotificationType(type));

export const getDailyCap = () => DAILY_NOTIFICATION_CAP;
