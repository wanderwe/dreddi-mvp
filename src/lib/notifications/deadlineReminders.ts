import { getPromiseInviteStatus, isPromiseAccepted, type PromiseAcceptance } from "@/lib/promiseAcceptance";
import { resolveCounterpartyId, resolveExecutorId } from "@/lib/promiseParticipants";
import type { NotificationRole, NotificationType } from "@/lib/notifications/types";

// Which deadline reminders a promise is due for right now. Pure: the cron runs it every few minutes
// and the dedupe keys make each reminder go once (decided 2026-12-07):
//
// to the one who promised (also a promise to oneself)
//   - halfway through, if the promise is longer than a month (added 2026-12-08: a week before is too
//     late to lose 5 kg by March);
//   - a week before, if the promise is longer than two weeks;
//   - a day before; 2 hours before for a promise made less than a day ahead;
//   - at the deadline, 3 days after and 7 days after (the last), then silence;
// to the one it was promised to
//   - at the deadline: «was it kept?» (not while a counter-condition is still unmet: they can't
//     confirm yet);
// to the author, while the other side has not accepted
//   - a day before (or 2 hours): send the link again.
//
// Each window has an end, so a cron that was down catches up only on the latest step, and promises
// long past their deadline stay quiet. The deadline is part of every key: a moved deadline starts over.

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

export type DeadlineReminderPromise = PromiseAcceptance & {
  id: string;
  title: string | null;
  status: string | null;
  due_at: string | null;
  created_at: string | null;
  creator_id: string;
  promisor_id: string | null;
  promisee_id: string | null;
  counterparty_id: string | null;
  condition_text?: string | null;
  condition_met_at?: string | null;
  activated_without_counterparty?: boolean | null;
};

export type PlannedDeadlineReminder = {
  userId: string;
  role: NotificationRole | undefined;
  type: NotificationType;
  dedupeKey: string;
};

// The cron looks at active promises with a deadline from LOOKBACK ago on (no end: the halfway point of a
// long promise comes months before its deadline).
export const LOOKBACK = 8 * DAY;
// Each step's window: missed by more than this (the cron was down), it is skipped.
const HALFWAY_WINDOW = 3 * DAY;

const OVERDUE_STEPS: { from: number; to: number; type: NotificationType; step: string }[] = [
  { from: 0, to: 3 * DAY, type: "deadline_passed", step: "0" },
  { from: 3 * DAY, to: 7 * DAY, type: "deadline_passed_3d", step: "3" },
  { from: 7 * DAY, to: LOOKBACK, type: "deadline_passed_7d", step: "7" },
];

const roleOf = (promise: DeadlineReminderPromise, userId: string): NotificationRole | undefined => {
  if (userId === promise.creator_id) return "creator";
  if (userId === resolveExecutorId(promise)) return "executor";
  return "counterparty";
};

export const planDeadlineReminders = (
  promise: DeadlineReminderPromise,
  now: Date
): PlannedDeadlineReminder[] => {
  if (promise.status !== "active" || !promise.due_at) return [];
  const due = new Date(promise.due_at).getTime();
  if (Number.isNaN(due)) return [];
  const created = promise.created_at ? new Date(promise.created_at).getTime() : due - DAY * 365;
  const t = now.getTime();
  const untilDue = due - t;
  const sinceDue = t - due;
  const stamp = Math.floor(due / 1000);
  const plan: PlannedDeadlineReminder[] = [];
  const add = (userId: string | null, type: NotificationType, key: string) => {
    if (!userId) return;
    plan.push({ userId, role: roleOf(promise, userId), type, dedupeKey: `${key}:${promise.id}:${userId}:${stamp}` });
  };

  // Made less than a day ahead: the person has just set the deadline, a «less than a day» right away
  // tells them nothing.
  const soonLead = due - created < DAY ? 2 * HOUR : DAY;
  const inSoonWindow = untilDue > 0 && untilDue <= soonLead;

  if (isPromiseAccepted(promise)) {
    const executorId = resolveExecutorId(promise);

    const halfway = created + (due - created) / 2;
    if (due - created > 30 * DAY && t >= halfway && t < halfway + HALFWAY_WINDOW && untilDue > 7 * DAY) {
      add(executorId, "reminder_halfway", "reminder_halfway");
    }
    if (due - created > 14 * DAY && untilDue <= 7 * DAY && untilDue > DAY) {
      add(executorId, "reminder_due_week", "reminder_due_week");
    }
    if (inSoonWindow) add(executorId, "reminder_due_24h", "reminder_due_soon");

    if (sinceDue >= 0) {
      const step = OVERDUE_STEPS.find((s) => sinceDue >= s.from && sinceDue < s.to);
      if (step) add(executorId, step.type, `reminder_overdue_${step.step}`);
    }
  }

  // The side that confirms: the other side of the promise, or the author watching a promise that went
  // ahead without the other side.
  const watchdog =
    promise.activated_without_counterparty && !promise.counterparty_id ? promise.creator_id : null;
  const confirmerId = isPromiseAccepted(promise) ? (resolveCounterpartyId(promise) ?? watchdog) : null;
  const executorId = resolveExecutorId(promise);
  const conditionPending = Boolean(promise.condition_text) && !promise.condition_met_at;
  if (sinceDue >= 0 && sinceDue < LOOKBACK && confirmerId && confirmerId !== executorId && !conditionPending) {
    add(confirmerId, "outcome_check", "outcome_check");
  }

  if (getPromiseInviteStatus(promise) === "awaiting_acceptance" && inSoonWindow) {
    add(promise.creator_id, "not_accepted_reminder", "not_accepted");
  }

  return plan;
};
