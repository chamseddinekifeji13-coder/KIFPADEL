-- Match ouvert 4/4 : verrouillage automatique + notifications joueurs.

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS locked_at timestamptz;

COMMENT ON COLUMN public.matches.locked_at IS
  'Horodatage du passage en status locked (4 joueurs actifs).';

CREATE OR REPLACE FUNCTION public.is_active_match_participant_row(
  p_status text,
  p_payment_method text DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT lower(coalesce(p_status, '')) IN ('pending', 'confirmed');
$$;

CREATE OR REPLACE FUNCTION public.count_active_match_participants(p_match_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.match_participants mp
  WHERE mp.match_id = p_match_id
    AND public.is_active_match_participant_row(mp.status, mp.payment_method);
$$;

CREATE OR REPLACE FUNCTION public.enqueue_match_full_locked_notifications(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match record;
  v_title text;
  v_body text;
BEGIN
  SELECT m.id, m.club_id, m.starts_at, coalesce(c.name, 'Club') AS club_name
  INTO v_match
  FROM public.matches m
  LEFT JOIN public.clubs c ON c.id = m.club_id
  WHERE m.id = p_match_id;

  IF v_match.id IS NULL THEN
    RETURN;
  END IF;

  v_title := 'Match complet — ' || v_match.club_name;
  v_body := v_match.club_name
    || '|'
    || to_char(v_match.starts_at AT TIME ZONE 'Africa/Tunis', 'DD/MM/YYYY')
    || '|'
    || to_char(v_match.starts_at AT TIME ZONE 'Africa/Tunis', 'HH24:MI')
    || '|'
    || 'https://www.kifpadel.tn/fr/matches/' || p_match_id::text;

  INSERT INTO public.notification_outbox (
    user_id, club_id, channel, kind, reference_id, title, body
  )
  SELECT
    mp.player_id,
    v_match.club_id,
    'whatsapp',
    'match_full_locked',
    p_match_id,
    v_title,
    v_body
  FROM public.match_participants mp
  LEFT JOIN public.player_notification_preferences pref ON pref.user_id = mp.player_id
  WHERE mp.match_id = p_match_id
    AND public.is_active_match_participant_row(mp.status, mp.payment_method)
    AND coalesce(pref.whatsapp_enabled, true) = true
    AND NOT EXISTS (
      SELECT 1 FROM public.notification_outbox o
      WHERE o.user_id = mp.player_id
        AND o.channel = 'whatsapp'
        AND o.kind = 'match_full_locked'
        AND o.reference_id = p_match_id
    );

  INSERT INTO public.notification_outbox (
    user_id, club_id, channel, kind, reference_id, title, body
  )
  SELECT
    mp.player_id,
    v_match.club_id,
    'email',
    'match_full_locked',
    p_match_id,
    v_title,
    v_body
  FROM public.match_participants mp
  LEFT JOIN public.player_notification_preferences pref ON pref.user_id = mp.player_id
  WHERE mp.match_id = p_match_id
    AND public.is_active_match_participant_row(mp.status, mp.payment_method)
    AND coalesce(pref.email_enabled, true) = true
    AND NOT EXISTS (
      SELECT 1 FROM public.notification_outbox o
      WHERE o.user_id = mp.player_id
        AND o.channel = 'email'
        AND o.kind = 'match_full_locked'
        AND o.reference_id = p_match_id
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_match_full_lock(p_match_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match record;
  v_active_count integer;
BEGIN
  IF p_match_id IS NULL THEN
    RETURN;
  END IF;

  SELECT id, status, locked_at
  INTO v_match
  FROM public.matches
  WHERE id = p_match_id
  FOR UPDATE;

  IF NOT FOUND OR v_match.status IN ('played', 'cancelled') THEN
    RETURN;
  END IF;

  v_active_count := public.count_active_match_participants(p_match_id);

  IF v_active_count >= 4 AND v_match.status = 'open' THEN
    UPDATE public.matches
    SET status = 'locked', locked_at = now()
    WHERE id = p_match_id;

    PERFORM public.enqueue_match_full_locked_notifications(p_match_id);
  ELSIF v_active_count < 4 AND v_match.status = 'locked' THEN
    UPDATE public.matches
    SET status = 'open', locked_at = NULL
    WHERE id = p_match_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_match_participants_sync_lock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match_id uuid;
BEGIN
  v_match_id := coalesce(NEW.match_id, OLD.match_id);
  PERFORM public.sync_match_full_lock(v_match_id);
  RETURN coalesce(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_match_participants_sync_lock ON public.match_participants;
CREATE TRIGGER trg_match_participants_sync_lock
  AFTER INSERT OR UPDATE OF status, payment_method OR DELETE
  ON public.match_participants
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_match_participants_sync_lock();

-- Étendre les kinds notification_outbox.
DO $$
DECLARE
  v_kind_constraint text;
BEGIN
  SELECT c.conname
  INTO v_kind_constraint
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'notification_outbox'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) LIKE '%kind%';

  IF v_kind_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.notification_outbox DROP CONSTRAINT %I', v_kind_constraint);
  END IF;
END
$$;

ALTER TABLE public.notification_outbox
  DROP CONSTRAINT IF EXISTS notification_outbox_kind_check;

ALTER TABLE public.notification_outbox
  ADD CONSTRAINT notification_outbox_kind_check
  CHECK (kind IN (
    'tournament',
    'club_event',
    'booking_underfilled_cancelled',
    'match_full_locked'
  ));
