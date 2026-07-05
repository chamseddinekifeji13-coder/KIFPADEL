import type { SupabaseClient } from "@supabase/supabase-js";

import { notifyBookingCancelled } from "@/modules/notifications/booking-cancelled";
import type {
  CancelBookingParticipationErrorCode,
  CancelBookingParticipationResult,
} from "@/modules/bookings/cancel-participation-types";

const ERROR_MESSAGES: Record<CancelBookingParticipationErrorCode, string> = {
  UNAUTHORIZED: "Session expirée. Reconnecte-toi pour annuler.",
  PARTICIPANT_NOT_FOUND: "Place introuvable sur cette réservation.",
  PARTICIPANT_NOT_ACTIVE: "Cette place n'est plus active.",
  BOOKING_NOT_FOUND: "Réservation introuvable.",
  BOOKING_NOT_CANCELLABLE: "Cette réservation ne peut plus être annulée.",
  BOOKING_ALREADY_STARTED: "La séance a déjà commencé.",
  CANCELLATION_DEADLINE_PASSED:
    "Délai d'annulation dépassé. Contacte le club si tu as un empêchement.",
  SERVER_ERROR: "Impossible d'annuler pour le moment. Réessaie dans un instant.",
};

type RpcRow = {
  ok?: boolean;
  error_code?: string | null;
  error_message?: string | null;
  refunded?: boolean;
};

function mapErrorCode(raw: string | null | undefined): CancelBookingParticipationErrorCode {
  const code = String(raw ?? "").trim().toUpperCase();
  if (code in ERROR_MESSAGES) {
    return code as CancelBookingParticipationErrorCode;
  }
  return "SERVER_ERROR";
}

export async function cancelBookingParticipationForUser(
  supabase: SupabaseClient,
  userId: string,
  bookingId: string,
): Promise<CancelBookingParticipationResult> {
  const { data, error } = await supabase.rpc("cancel_booking_participant_atomic", {
    p_booking_id: bookingId,
    p_user_id: userId,
  });

  if (error) {
    console.error("[cancelBookingParticipationForUser]", error.message);
    return { ok: false, error: ERROR_MESSAGES.SERVER_ERROR, code: "SERVER_ERROR" };
  }

  const row = (Array.isArray(data) ? data[0] : data) as RpcRow | null;
  if (!row?.ok) {
    const code = mapErrorCode(row?.error_code);
    return {
      ok: false,
      code,
      error: row?.error_message?.trim() || ERROR_MESSAGES[code],
    };
  }

  void notifyBookingCancelled({
    bookingId,
    playerId: userId,
    refunded: Boolean(row.refunded),
  });

  return { ok: true, refunded: Boolean(row.refunded) };
}
