-- «Сам за обох» (2026-12-07): one person writes both positions and gets the verdict at once.
-- The verdict shows «Зі слів однієї сторони», and there is no reply round.
-- Apply BEFORE deploying: the code reads this column for every dispute.
ALTER TABLE public.quick_disputes
  ADD COLUMN IF NOT EXISTS one_sided boolean NOT NULL DEFAULT false;
