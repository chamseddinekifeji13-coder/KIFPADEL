-- Outbox : retries + index pour cron Vercel (Sprint 1 — S1-T04).

ALTER TABLE public.notification_outbox
  ADD COLUMN IF NOT EXISTS retry_count smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at timestamptz;

COMMENT ON COLUMN public.notification_outbox.retry_count IS
  'Nombre de tentatives d envoi échouées (hors skipped).';
COMMENT ON COLUMN public.notification_outbox.next_retry_at IS
  'Prochaine tentative programmée ; NULL = prêt immédiatement.';

DROP INDEX IF EXISTS public.notification_outbox_pending_retry_idx;
CREATE INDEX IF NOT EXISTS notification_outbox_pending_retry_idx
  ON public.notification_outbox (coalesce(next_retry_at, created_at), created_at)
  WHERE status = 'pending';
