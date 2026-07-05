export type CancelBookingParticipationErrorCode =
  | "UNAUTHORIZED"
  | "PARTICIPANT_NOT_FOUND"
  | "PARTICIPANT_NOT_ACTIVE"
  | "BOOKING_NOT_FOUND"
  | "BOOKING_NOT_CANCELLABLE"
  | "BOOKING_ALREADY_STARTED"
  | "CANCELLATION_DEADLINE_PASSED"
  | "SERVER_ERROR";

export type CancelBookingParticipationResult =
  | { ok: true; refunded: boolean }
  | { ok: false; error: string; code: CancelBookingParticipationErrorCode };
