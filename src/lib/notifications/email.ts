import type { SupabaseClient } from "@supabase/supabase-js";
import type { NotificationType } from "@/lib/notifications/types";

const EMAIL_ELIGIBLE_TYPES = new Set<NotificationType>([
  "invite",
  "accepted",
  "invite_declined",
  "marked_completed",
  "disputed",
  "completion_waiting",
  "completion_followup",
  "completion_final_notice",
  "completion_auto_confirmed",
  "dispute_verdict",
  "dispute_reply",
  "reminder_due_week",
  "reminder_halfway",
  "reminder_due_24h",
  "deadline_passed",
  "deadline_passed_3d",
  "deadline_passed_7d",
  "outcome_check",
  "not_accepted_reminder",
  "reminder_overdue",
  "reminder_deadline",
  "reminder_manual",
  "due_soon",
  "overdue",
  "admin_new_feedback",
]);

type EmailSendStatus = "sent" | "failed" | "provider_not_configured" | "disabled";
type EmailProvider = "resend" | "none";

type EmailPayload = {
  eventId: string;
  userId: string;
  promiseId: string | null;
  type: NotificationType;
  dedupeKey: string;
  ctaUrl: string;
  title: string;
  body: string;
  // Set for the deadline reminders, which are written in the reader's language end to end.
  locale?: "en" | "uk";
  ctaLabel?: string | null;
  promiseTitle?: string | null;
};

// Deadline reminders: the letter repeats the notification itself (already in the reader's language),
// with the promise named in the subject.
const LOCALIZED_REMINDER_TYPES = new Set<NotificationType>([
  "reminder_halfway",
  "reminder_due_week",
  "reminder_due_24h",
  "deadline_passed",
  "deadline_passed_3d",
  "deadline_passed_7d",
  "outcome_check",
  "not_accepted_reminder",
]);

// Texts can carry what people typed (a promise title), so the HTML part never takes them as markup.
const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type EmailLogOptions = {
  provider?: EmailProvider;
  providerId?: string | null;
  error?: string | null;
  toEmail?: string | null;
};

const getBaseUrl = () =>
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "http://localhost:3000";

const absoluteUrl = (path: string) => {
  if (/^https?:\/\//.test(path)) return path;
  return `${getBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
};

const resolveEmailProvider = (): EmailProvider => {
  if (process.env.RESEND_API_KEY) return "resend";
  return "none";
};

const renderTemplate = (data: {
  heading: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  manageUrl: string;
  footer?: { before: string; link: string };
}) => {
  const footer = data.footer ?? { before: "Need fewer alerts?", link: "Manage notifications" };
  const html = `
  <div style="font-family: Inter, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; line-height: 1.5;">
    <p style="font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #065f46; margin: 0 0 12px;">Dreddi</p>
    <h1 style="font-size: 20px; margin: 0 0 12px;">${escapeHtml(data.heading)}</h1>
    <p style="font-size: 15px; margin: 0 0 20px;">${escapeHtml(data.message)}</p>
    <p style="margin: 0 0 20px;">
      <a href="${data.ctaUrl}" style="display: inline-block; background: #10b981; color: #ffffff; text-decoration: none; padding: 10px 14px; border-radius: 10px; font-weight: 600;">${escapeHtml(data.ctaLabel)}</a>
    </p>
    <p style="font-size: 13px; color: #475569; margin: 0;">${footer.before} <a href="${data.manageUrl}">${footer.link}</a></p>
  </div>`.trim();

  const text = [
    `Dreddi`,
    "",
    data.heading,
    "",
    data.message,
    "",
    `${data.ctaLabel}: ${data.ctaUrl}`,
    "",
    `${footer.before} ${footer.link}: ${data.manageUrl}`,
  ].join("\n");

  return { html, text };
};

const resolveEmailCopy = (payload: EmailPayload) => {
  const manageUrl = absoluteUrl("/notifications");
  const ctaUrl = absoluteUrl(payload.ctaUrl);

  if (LOCALIZED_REMINDER_TYPES.has(payload.type)) {
    const uk = payload.locale === "uk";
    const content = renderTemplate({
      heading: payload.title,
      message: payload.body,
      ctaLabel: payload.ctaLabel || (uk ? "Відкрити обіцянку" : "Open promise"),
      ctaUrl,
      manageUrl,
      footer: uk
        ? { before: "Менше листів?", link: "Налаштування сповіщень" }
        : { before: "Fewer emails?", link: "Notification settings" },
    });
    const named = payload.promiseTitle ? (uk ? `«${payload.promiseTitle}»` : `“${payload.promiseTitle}”`) : null;
    return { subject: named ? `${payload.title}: ${named}` : payload.title, ...content };
  }

  switch (payload.type) {
    case "invite": {
      const content = renderTemplate({
        heading: "You've been invited to a promise",
        message: payload.body || "Open the invite to accept or decline.",
        ctaLabel: "Review invite",
        ctaUrl,
        manageUrl,
      });
      return { subject: "You've been invited to a promise", ...content };
    }
    case "accepted": {
      const content = renderTemplate({
        heading: "Your invite was accepted",
        message: payload.body || "The other person accepted your invite.",
        ctaLabel: "Open promise",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Invite accepted", ...content };
    }
    case "invite_declined": {
      const content = renderTemplate({
        heading: "Your invite was declined",
        message: payload.body || "The other person declined your invite.",
        ctaLabel: "View details",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Invite declined", ...content };
    }
    case "dispute_verdict": {
      const content = renderTemplate({
        heading: payload.title || "Who's right?",
        message: payload.body || "Dreddi gave a verdict in your dispute.",
        ctaLabel: "Open",
        ctaUrl,
        manageUrl,
      });
      return { subject: payload.title || "Who's right?", ...content };
    }
    case "dispute_reply": {
      const content = renderTemplate({
        heading: payload.title || "Who's right?",
        message: payload.body || "The other side disagrees with the verdict and sent a reply.",
        ctaLabel: "Open",
        ctaUrl,
        manageUrl,
      });
      return { subject: payload.title || "Who's right?", ...content };
    }
    case "completion_final_notice": {
      const content = renderTemplate({
        heading: "Final reminder: confirm or dispute",
        message: payload.body || "The promise will soon be counted as kept without your answer.",
        ctaLabel: "Review",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Final reminder", ...content };
    }
    case "completion_auto_confirmed": {
      const content = renderTemplate({
        heading: "Promise counted as kept",
        message: payload.body || "The promise was counted as kept.",
        ctaLabel: "Open",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Promise counted as kept", ...content };
    }
    case "marked_completed":
    case "completion_waiting": {
      const content = renderTemplate({
        heading: "Action needed: confirm or dispute",
        message: payload.body || "The other side marked the promise as done. Confirm or dispute it.",
        ctaLabel: "Review",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Confirm or dispute", ...content };
    }
    case "reminder_due_24h":
    case "due_soon": {
      const content = renderTemplate({
        heading: "Due in less than a day",
        message: payload.body || "Your promise is due soon.",
        ctaLabel: "Open promise",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Due in less than a day", ...content };
    }
    case "reminder_manual": {
      const content = renderTemplate({
        heading: "A reminder from the other side",
        message: payload.body || "The other side sent you a reminder about your promise.",
        ctaLabel: "Open promise",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Promise reminder", ...content };
    }
    case "reminder_overdue":
    case "deadline_passed":
    case "reminder_deadline":
    case "overdue": {
      const content = renderTemplate({
        heading: "Promise overdue",
        message: payload.body || "The deadline has passed. Open the promise to see what's next.",
        ctaLabel: "Open promise",
        ctaUrl,
        manageUrl,
      });
      return { subject: "Promise overdue", ...content };
    }
    case "admin_new_feedback": {
      const content = renderTemplate({
        heading: payload.title,
        message: payload.body,
        ctaLabel: "Open feedback",
        ctaUrl,
        manageUrl,
      });
      return { subject: "New Dreddi feedback", ...content };
    }
    default: {
      const content = renderTemplate({
        heading: payload.title,
        message: payload.body,
        ctaLabel: "Open Dreddi",
        ctaUrl,
        manageUrl,
      });
      return { subject: payload.title, ...content };
    }
  }
};

const logEmailSend = async (
  admin: SupabaseClient,
  payload: EmailPayload,
  status: EmailSendStatus,
  options?: EmailLogOptions
) => {
  const provider = options?.provider ?? resolveEmailProvider();
  const errorMessage = options?.error?.slice(0, 2000) ?? null;

  const attemptAt = new Date().toISOString();
  const attemptStatus = status === "sent" ? "sent" : "failed";

  await admin
    .from("notifications")
    .update({
      last_email_attempt_at: attemptAt,
      last_email_attempt_status: attemptStatus,
      last_email_attempt_error: errorMessage,
    })
    .eq("id", payload.eventId);

  await admin.from("notification_email_sends").insert({
    event_id: payload.eventId,
    user_id: payload.userId,
    type: payload.type,
    promise_id: payload.promiseId ?? null,
    status,
    provider,
    provider_id: options?.providerId ?? null,
    dedupe_key: payload.dedupeKey,
    error_message: errorMessage,
    to_email: options?.toEmail ?? null,
  });

  const logData = {
    eventType: payload.type,
    eventId: payload.eventId,
    userId: payload.userId,
    dedupeKey: payload.dedupeKey,
    status,
    provider,
    providerMessageId: options?.providerId ?? null,
    toEmail: options?.toEmail ?? null,
    error: errorMessage,
  };

  if (status === "sent") {
    console.info("[notifications] email_send", logData);
    return;
  }

  console.error("[notifications] email_send", logData);
};

export const maybeSendNotificationEmail = async (admin: SupabaseClient, payload: EmailPayload) => {
  if (!EMAIL_ELIGIBLE_TYPES.has(payload.type)) {
    console.info("[notifications] email_skipped", {
      eventType: payload.type,
      eventId: payload.eventId,
      userId: payload.userId,
      dedupeKey: payload.dedupeKey,
      reason: "email_type_not_supported",
    });
    return { sent: false, skippedReason: "email_type_not_supported" };
  }

  const { data: existing } = await admin
    .from("notification_email_sends")
    .select("id")
    .eq("user_id", payload.userId)
    .eq("type", payload.type)
    .eq("dedupe_key", payload.dedupeKey)
    .maybeSingle();

  if (existing?.id) {
    return { sent: false, skippedReason: "dedupe_key_exists" };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("email_notifications_enabled,deleted_at")
    .eq("id", payload.userId)
    .maybeSingle<{ email_notifications_enabled: boolean | null; deleted_at: string | null }>();

  // An account waiting for deletion gets no letters, as if notifications were off.
  if (profile?.email_notifications_enabled === false || profile?.deleted_at) {
    console.info("[notifications] email_skipped", {
      type: payload.type,
      userId: payload.userId,
      reason: "user_disabled",
    });
    await logEmailSend(admin, payload, "disabled");
    return { sent: false, skippedReason: "email_notifications_disabled" };
  }

  const getUserById = admin.auth?.admin?.getUserById?.bind(admin.auth.admin);
  if (!getUserById) {
    await logEmailSend(admin, payload, "failed", {
      error: "Supabase admin auth.getUserById is unavailable",
    });
    return { sent: false, skippedReason: "resend_failed" };
  }

  const { data: userData, error: userError } = await getUserById(payload.userId);
  const to = userData.user?.email;
  if (userError || !to) {
    console.info("[notifications] email_skipped", {
      type: payload.type,
      userId: payload.userId,
      reason: "no_email",
    });
    await logEmailSend(admin, payload, "failed", {
      error: userError?.message ?? "No recipient email found",
    });
    return { sent: false, skippedReason: "missing_recipient_email" };
  }

  const provider = resolveEmailProvider();
  if (provider === "none") {
    console.info("[notifications] email_skipped", {
      type: payload.type,
      userId: payload.userId,
      reason: "no_provider",
    });
    await logEmailSend(admin, payload, "provider_not_configured", {
      provider,
      toEmail: to,
      error: "Missing RESEND_API_KEY",
    });
    return { sent: false, skippedReason: "email_provider_not_configured" };
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
  const copy = resolveEmailCopy(payload);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject: copy.subject,
        html: copy.html,
        text: copy.text,
      }),
    });

    if (!response.ok) {
      const responseText = await response.text().catch(() => "Unknown provider error");
      await logEmailSend(admin, payload, "failed", {
        provider,
        toEmail: to,
        error: `Resend error ${response.status}: ${responseText}`,
      });
      return { sent: false, skippedReason: "resend_failed" };
    }

    const body = (await response.json().catch(() => null)) as { id?: string } | null;
    await logEmailSend(admin, payload, "sent", {
      provider,
      providerId: body?.id ?? null,
      toEmail: to,
    });
    return { sent: true };
  } catch (error) {
    await logEmailSend(admin, payload, "failed", {
      provider,
      toEmail: to,
      error: error instanceof Error ? error.message : String(error),
    });
    return { sent: false, skippedReason: "resend_failed" };
  }
};

export const isEmailEligibleType = (type: NotificationType) => EMAIL_ELIGIBLE_TYPES.has(type);
export const getConfiguredEmailProvider = resolveEmailProvider;
