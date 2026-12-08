-- Halfway reminder for promises longer than a month (2026-12-08): a week before the deadline is too late
-- to lose 5 kg by March. Apply BEFORE deploying: the old check refuses the new type.
-- The list is the one from 20261207120000_deadline_reminders.sql plus 'reminder_halfway'.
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
      'not_accepted_reminder',
      'reminder_halfway'
    )
  );
