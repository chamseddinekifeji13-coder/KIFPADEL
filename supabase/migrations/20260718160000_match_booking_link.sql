-- Lien optionnel match ouvert ↔ réservation terrain (1 match max par réservation).

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS matches_booking_id_unique_idx
  ON public.matches (booking_id)
  WHERE booking_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS matches_booking_id_idx
  ON public.matches (booking_id)
  WHERE booking_id IS NOT NULL;

COMMENT ON COLUMN public.matches.booking_id IS
  'Réservation terrain associée (créneau club/court/horaire alignés).';

CREATE OR REPLACE FUNCTION public.create_match_from_booking(
  p_booking_id uuid,
  p_match_gender_type text DEFAULT 'all'
)
RETURNS TABLE (
  ok boolean,
  match_id uuid,
  error_code text,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid;
  v_booking record;
  v_existing_match_id uuid;
  v_match_id uuid;
  v_price numeric(10, 2);
  v_gender_type text;
  v_ends_at timestamptz;
BEGIN
  v_user := auth.uid();
  IF v_user IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, 'UNAUTHORIZED', 'Connexion requise.';
    RETURN;
  END IF;

  IF p_booking_id IS NULL THEN
    RETURN QUERY SELECT false, NULL::uuid, 'INVALID_INPUT', 'Réservation introuvable.';
    RETURN;
  END IF;

  v_gender_type := lower(trim(coalesce(p_match_gender_type, 'all')));
  IF v_gender_type NOT IN ('all', 'men_only', 'women_only', 'mixed') THEN
    v_gender_type := 'all';
  END IF;

  SELECT
    b.id,
    b.club_id,
    b.court_id,
    b.created_by,
    b.starts_at,
    b.ends_at,
    b.status
  INTO v_booking
  FROM public.bookings b
  WHERE b.id = p_booking_id;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::uuid, 'BOOKING_NOT_FOUND', 'Réservation introuvable.';
    RETURN;
  END IF;

  IF lower(coalesce(v_booking.status, '')) IN ('cancelled', 'expired') THEN
    RETURN QUERY SELECT false, NULL::uuid, 'BOOKING_CLOSED', 'Cette réservation n''est plus active.';
    RETURN;
  END IF;

  IF v_booking.starts_at < now() - interval '5 minutes' THEN
    RETURN QUERY SELECT false, NULL::uuid, 'BOOKING_PAST', 'Ce créneau est déjà passé.';
    RETURN;
  END IF;

  IF v_booking.created_by <> v_user
    AND NOT EXISTS (
      SELECT 1
      FROM public.booking_participants bp
      WHERE bp.booking_id = p_booking_id
        AND bp.player_id = v_user
        AND public.is_booking_participant_active(bp.status, bp.created_at)
    )
  THEN
    RETURN QUERY SELECT false, NULL::uuid, 'FORBIDDEN', 'Tu n''es pas inscrit sur cette réservation.';
    RETURN;
  END IF;

  SELECT m.id
  INTO v_existing_match_id
  FROM public.matches m
  WHERE m.booking_id = p_booking_id
  LIMIT 1;

  IF v_existing_match_id IS NOT NULL THEN
    RETURN QUERY SELECT true, v_existing_match_id, NULL::text, NULL::text;
    RETURN;
  END IF;

  SELECT coalesce(
    nullif(c.price_per_player, 0),
    nullif(c.price_per_slot / 4.0, 0),
    10
  )
  INTO v_price
  FROM public.courts c
  WHERE c.id = v_booking.court_id;

  v_price := coalesce(v_price, 10);
  v_ends_at := coalesce(
    v_booking.ends_at,
    v_booking.starts_at + interval '90 minutes'
  );

  INSERT INTO public.matches (
    club_id,
    court_id,
    created_by,
    starts_at,
    ends_at,
    status,
    match_gender_type,
    price_per_player,
    booking_id
  )
  VALUES (
    v_booking.club_id,
    v_booking.court_id,
    v_user,
    v_booking.starts_at,
    v_ends_at,
    'open',
    v_gender_type,
    v_price,
    p_booking_id
  )
  RETURNING id INTO v_match_id;

  INSERT INTO public.match_participants (
    match_id,
    player_id,
    team,
    status,
    share_price
  )
  VALUES (
    v_match_id,
    v_user,
    'A',
    'pending',
    v_price
  );

  RETURN QUERY SELECT true, v_match_id, NULL::text, NULL::text;
END;
$$;

REVOKE ALL ON FUNCTION public.create_match_from_booking(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_match_from_booking(uuid, text) TO authenticated;
