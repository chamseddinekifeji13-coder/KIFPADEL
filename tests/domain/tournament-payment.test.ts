import { describe, it, expect } from "vitest";

import {
  tournamentEntryFeeAmount,
  tournamentRequiresPayment,
} from "@/domain/rules/tournament-payment";

describe("tournament-payment", () => {
  it("tournamentEntryFeeAmount converts cents to DT", () => {
    expect(tournamentEntryFeeAmount(null)).toBe(0);
    expect(tournamentEntryFeeAmount(0)).toBe(0);
    expect(tournamentEntryFeeAmount(2500)).toBe(25);
    expect(tournamentEntryFeeAmount(1999)).toBe(19.99);
  });

  it("tournamentRequiresPayment", () => {
    expect(tournamentRequiresPayment(null)).toBe(false);
    expect(tournamentRequiresPayment(100)).toBe(true);
  });
});
