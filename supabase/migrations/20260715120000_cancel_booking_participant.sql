-- Annulation volontaire d'une place réservation par le joueur (Sprint 1 — S1-T01).

CREATE OR REPLACE FUNCTION public.cancel_booking_participant_atomic(
  p_booking_id uuid,
  p_user_id uuid
)
RETURNS TABLE (
  ok boolean,
  error_code text,
  error_message text,
  refunded boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_bp public.booking_participants%ROWTYPE;
  v_booking public.bookings%ROWTYPE;
  v_free_hours smallint;
  v_hours_left numeric;
  v_had_wallet_payment boolean;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RETURN QUERY SELECT false, 'UNAUTHORIZED', 'User is not authorized for this cancellation.', false;
    RETURN;
  END IF;

  SELECT * INTO v_bp
  FROM public.booking_participants
  WHERE booking_id = p_booking_id
    AND player_id = p_user_id
  FOR UPDATE;

  IF v_bp.id IS NULL THEN
    RETURN QUERY SELECT false, 'PARTICIPANT_NOT_FOUND', 'Booking participant not found.', false;
    RETURN;
  END IF;

  IF NOT public.is_booking_participant_active(v_bp.status, v_bp.created_at) THEN
    RETURN QUERY SELECT false, 'PARTICIPANT_NOT_ACTIVE', 'This seat is no longer active.', false;
    RETURN;
  END IF;

  SELECT * INTO v_booking
  FROM public.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF v_booking.id IS NULL THEN
    RETURN QUERY SELECT false, 'BOOKING_NOT_FOUND', 'Booking not found.', false;
    RETURN;
  END IF;

  IF lower(v_booking.status::text) IN ('cancelled', 'completed', 'no_show', 'expired') THEN
    RETURN QUERY SELECT false, 'BOOKING_NOT_CANCELLABLE', 'This booking can no longer be cancelled.', false;
    RETURN;
  END IF;

  IF v_booking.starts_at <= now() THEN
    RETURN QUERY SELECT false, 'BOOKING_ALREADY_STARTED', 'The session has already started.', false;
    RETURN;
  END IF;

  SELECT c.free_cancellation_hours INTO v_free_hours
  FROM public.clubs c
  WHERE c.id = v_booking.club_id;

  v_free_hours := coalesce(v_free_hours, 24);
  v_hours_left := extract(epoch FROM (v_booking.starts_at - now())) / 3600.0;

  IF v_hours_left < v_free_hours THEN
    RETURN QUERY SELECT
      false,
      'CANCELLATION_DEADLINE_PASSED',
      format('Cancellation is only allowed at least %s hours before the session.', v_free_hours),
      false;
    RETURN;
  END IF;

  v_had_wallet_payment :=
    lower(coalesce(v_bp.payment_method, '')) IN ('wallet', 'online')
    AND v_bp.payment_confirmed_at IS NOT NULL;

  IF v_had_wallet_payment THEN
    PERFORM public.refund_booking_participant_wallet_if_needed(v_bp.id);
  END IF;

  UPDATE public.booking_participants
  SET status = 'cancelled'
  WHERE id = v_bp.id;

  UPDATE public.booking_participant_invites
  SET status = 'cancelled'
  WHERE booking_id = p_booking_id
    AND status = 'pending'
    AND (
      seat_index IS NULL
      OR seat_index = v_bp.seat_index
    );

  RETURN QUERY SELECT true, NULL::text, NULL::text, v_had_wallet_payment;
END;
$$;

COMMENT ON FUNCTION public.cancel_booking_participant_atomic(uuid, uuid) IS
  'Player cancels their seat: validates free_cancellation_hours, refunds wallet if paid, frees slot via participant trigger.';

REVOKE ALL ON FUNCTION public.cancel_booking_participant_atomic(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_booking_participant_atomic(uuid, uuid) TO authenticated;
