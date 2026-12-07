-- Deadline reminders, decided 2026-12-07 (src/lib/notifications/deadlineReminders.ts).
-- Apply BEFORE deploying the code: the new types are refused by the old check.

-- 1. New notification types: a week before, 3 and 7 days after the deadline, «was it kept?» to the
--    other side, and «not accepted yet» to the author. The list is the one on prod plus these five.
ALTER TABLE public.notifications
  DROP CONSTRAINT IF EXISTS notifications_type_valid;

ALTER TABLE public.notifications
  ADD CONSTRAINT notifications_type_valid
  CHECK (
    type IN (
      'accepted',
      'invite',
      'invite_followup',
      'invite_declined',
      'invite_ignored',
      'invite_withdrawn',
      'marked_completed',
      'confirmed',
      'disputed',
      'reminder_due_24h',
      'deadline_passed',
      'manual_reminder',
      'reminder_deadline',
      'reminder_overdue',
      'reminder_manual',
      'due_soon',
      'overdue',
      'completion_waiting',
      'completion_followup',
      'dispute',
      'public_agreement_accepted',
      'public_agreement_completed',
      'public_agreement_fulfilled',
      'public_agreement_disputed',
      'public_agreement_updated',
      'public_agreement_deadline',
      'agreement_updated',
      'counter_condition_proposed',
      'counter_condition_confirmed',
      'counter_condition_rejected',
      'admin_new_feedback',
      'completion_final_notice',
      'completion_auto_confirmed',
      'dispute_wording',
      'dispute_verdict',
      'dispute_reply',
      'dispute_reviewed',
      'reminder_due_week',
      'deadline_passed_3d',
      'deadline_passed_7d',
      'outcome_check',
      'not_accepted_reminder'
    )
  );

-- 2. The email log. The code has written these columns since June, but the migrations that add them
--    (20260606100000, 20260606120000) never reached prod, so every log write failed and
--    notification_email_sends stayed empty. Only the columns here: those two files also narrow the
--    type check above and must not be applied.
ALTER TABLE public.notification_email_sends
  ADD COLUMN IF NOT EXISTS promise_id uuid REFERENCES public.promises(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS notification_email_sends_reminder_rate_idx
  ON public.notification_email_sends (user_id, promise_id, type, created_at DESC);

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS last_email_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_email_attempt_status text,
  ADD COLUMN IF NOT EXISTS last_email_attempt_error text;
