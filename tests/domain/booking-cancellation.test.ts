import { describe, expect, it } from "vitest";

import {
  evaluateBookingCancellationEligibility,
  hoursUntilStart,
  resolveFreeCancellationHours,
} from "../../src/domain/rules/booking-cancellation";

describe("booking cancellation rules", () => {
  const startsAt = "2026-07-10T18:00:00.000Z";

  it("allows cancellation when outside free window", () => {
    const now = new Date("2026-07-09T10:00:00.000Z");
    const result = evaluateBookingCancellationEligibility({
      bookingStatus: "confirmed",
      participantStatus: "confirmed",
      participantCreatedAt: now,
      startsAt,
      freeCancellationHours: 24,
      now,
    });
    expect(result.eligible).toBe(true);
  });

  it("blocks when inside free cancellation window", () => {
    const now = new Date("2026-07-10T12:00:00.000Z");
    const result = evaluateBookingCancellationEligibility({
      bookingStatus: "confirmed",
      participantStatus: "confirmed",
      participantCreatedAt: now,
      startsAt,
      freeCancellationHours: 24,
      now,
    });
    expect(result.eligible).toBe(false);
    if (!result.eligible) {
      expect(result.reason).toBe("deadline_passed");
    }
  });

  it("blocks when session already started", () => {
    const now = new Date("2026-07-10T19:00:00.000Z");
    const result = evaluateBookingCancellationEligibility({
      bookingStatus: "confirmed",
      participantStatus: "confirmed",
      participantCreatedAt: now,
      startsAt,
      freeCancellationHours: 24,
      now,
    });
    expect(result.eligible).toBe(false);
    if (!result.eligible) {
      expect(result.reason).toBe("already_started");
    }
  });

  it("defaults free cancellation hours to 24", () => {
    expect(resolveFreeCancellationHours(null)).toBe(24);
    expect(resolveFreeCancellationHours(48)).toBe(48);
    expect(resolveFreeCancellationHours(999)).toBe(72);
  });

  it("computes hours until start", () => {
    const now = new Date("2026-07-09T12:00:00.000Z");
    expect(hoursUntilStart(startsAt, now)).toBe(30);
  });
});
