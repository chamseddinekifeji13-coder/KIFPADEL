import { DEFAULT_CLUB_FINANCIAL_POLICY } from "@/domain/rules/club-financial-policy";
import { isBookingParticipantActive } from "@/domain/rules/booking-participant";

export type BookingCancellationBlockReason =
  | "participant_inactive"
  | "booking_not_cancellable"
  | "already_started"
  | "deadline_passed";

export type BookingCancellationEligibility =
  | { eligible: true; freeCancellationHours: number }
  | { eligible: false; reason: BookingCancellationBlockReason; freeCancellationHours: number };

const NON_CANCELLABLE_BOOKING_STATUSES = new Set([
  "cancelled",
  "completed",
  "no_show",
  "expired",
]);

export function resolveFreeCancellationHours(raw: unknown): number {
  if (raw == null || raw === "") {
    return DEFAULT_CLUB_FINANCIAL_POLICY.freeCancellationHours;
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_CLUB_FINANCIAL_POLICY.freeCancellationHours;
  return Math.min(72, Math.max(1, Math.round(n)));
}

export function hoursUntilStart(startsAt: string | Date, now: Date = new Date()): number {
  const startMs = new Date(startsAt).getTime();
  if (!Number.isFinite(startMs)) return 0;
  return (startMs - now.getTime()) / (60 * 60 * 1000);
}

export function evaluateBookingCancellationEligibility(input: {
  bookingStatus: string;
  participantStatus: string;
  participantCreatedAt: string | Date;
  startsAt: string | Date;
  freeCancellationHours?: number | null;
  now?: Date;
}): BookingCancellationEligibility {
  const freeCancellationHours = resolveFreeCancellationHours(input.freeCancellationHours);
  const now = input.now ?? new Date();

  if (
    !isBookingParticipantActive(input.participantStatus, input.participantCreatedAt) ||
    NON_CANCELLABLE_BOOKING_STATUSES.has(String(input.bookingStatus ?? "").toLowerCase())
  ) {
    return { eligible: false, reason: "participant_inactive", freeCancellationHours };
  }

  if (NON_CANCELLABLE_BOOKING_STATUSES.has(String(input.participantStatus ?? "").toLowerCase())) {
    return { eligible: false, reason: "booking_not_cancellable", freeCancellationHours };
  }

  const hoursLeft = hoursUntilStart(input.startsAt, now);
  if (hoursLeft <= 0) {
    return { eligible: false, reason: "already_started", freeCancellationHours };
  }

  if (hoursLeft < freeCancellationHours) {
    return { eligible: false, reason: "deadline_passed", freeCancellationHours };
  }

  return { eligible: true, freeCancellationHours };
}
