import { describe, it, expect } from "vitest";

import {
  firstKnockoutPairingIndices,
  findKnockoutRoundReadyToAdvance,
  isKnockoutTournamentComplete,
  knockoutNextRoundLabel,
  knockoutRoundDisplayLabel,
  isPowerOfTwoTeamCount,
  knockoutRoundLabel,
  nextKnockoutRoundPairings,
} from "@/domain/rules/tournament-bracket";

describe("tournament-bracket", () => {
  it("isPowerOfTwoTeamCount", () => {
    expect(isPowerOfTwoTeamCount(1)).toBe(false);
    expect(isPowerOfTwoTeamCount(2)).toBe(true);
    expect(isPowerOfTwoTeamCount(4)).toBe(true);
    expect(isPowerOfTwoTeamCount(8)).toBe(true);
    expect(isPowerOfTwoTeamCount(6)).toBe(false);
  });

  it("firstKnockoutPairingIndices pour 8 équipes", () => {
    expect(firstKnockoutPairingIndices(8)).toEqual([
      [0, 7],
      [1, 6],
      [2, 5],
      [3, 4],
    ]);
  });

  it("knockoutRoundLabel", () => {
    expect(knockoutRoundLabel(8)).toBe("qf");
    expect(knockoutRoundLabel(4)).toBe("semi");
    expect(knockoutRoundLabel(2)).toBe("final");
  });

  it("knockoutNextRoundLabel", () => {
    expect(knockoutNextRoundLabel("r16")).toBe("qf");
    expect(knockoutNextRoundLabel("qf")).toBe("semi");
    expect(knockoutNextRoundLabel("semi")).toBe("final");
    expect(knockoutNextRoundLabel("final")).toBeNull();
  });

  it("nextKnockoutRoundPairings", () => {
    const qf = [
      { position: 0, team1EntryId: "a", team2EntryId: "b", winnerTeam: "A" as const },
      { position: 1, team1EntryId: "c", team2EntryId: "d", winnerTeam: "B" as const },
      { position: 2, team1EntryId: "e", team2EntryId: "f", winnerTeam: "A" as const },
      { position: 3, team1EntryId: "g", team2EntryId: "h", winnerTeam: "A" as const },
    ];
    expect(nextKnockoutRoundPairings(qf)).toEqual({
      ok: true,
      pairs: [
        ["a", "d"],
        ["e", "g"],
      ],
    });
    expect(nextKnockoutRoundPairings([qf[0]!])).toEqual({
      ok: false,
      reason: "invalid_match_count",
    });
    expect(
      nextKnockoutRoundPairings([
        { position: 0, team1EntryId: "a", team2EntryId: "b", winnerTeam: null },
        { position: 1, team1EntryId: "c", team2EntryId: "d", winnerTeam: "B" },
      ]),
    ).toEqual({ ok: false, reason: "incomplete_round" });
  });

  it("findKnockoutRoundReadyToAdvance", () => {
    const matches = [
      { round: "qf", position: 0, category: null, team1EntryId: "a", team2EntryId: "b", winnerTeam: "A" as const },
      { round: "qf", position: 1, category: null, team1EntryId: "c", team2EntryId: "d", winnerTeam: "B" as const },
      { round: "qf", position: 2, category: null, team1EntryId: "e", team2EntryId: "f", winnerTeam: "A" as const },
      { round: "qf", position: 3, category: null, team1EntryId: "g", team2EntryId: "h", winnerTeam: "A" as const },
    ];
    expect(findKnockoutRoundReadyToAdvance(matches, null)).toEqual({
      currentRound: "qf",
      nextRound: "semi",
    });
    const withSemi = [
      ...matches,
      { round: "semi", position: 0, category: null, team1EntryId: "a", team2EntryId: "d", winnerTeam: null },
      { round: "semi", position: 1, category: null, team1EntryId: "e", team2EntryId: "g", winnerTeam: null },
    ];
    expect(findKnockoutRoundReadyToAdvance(withSemi, null)).toBeNull();
  });

  it("isKnockoutTournamentComplete", () => {
    const bracket = [
      { round: "qf", position: 0, category: null, team1EntryId: "a", team2EntryId: "b", winnerTeam: "A" as const },
      { round: "qf", position: 1, category: null, team1EntryId: "c", team2EntryId: "d", winnerTeam: "B" as const },
      { round: "semi", position: 0, category: null, team1EntryId: "a", team2EntryId: "d", winnerTeam: "A" as const },
      { round: "final", position: 0, category: null, team1EntryId: "a", team2EntryId: "x", winnerTeam: "A" as const },
    ];
    expect(isKnockoutTournamentComplete(bracket, [null])).toBe(true);
    expect(isKnockoutTournamentComplete(bracket.slice(0, 3), [null])).toBe(false);
  });

  it("knockoutRoundDisplayLabel", () => {
    expect(knockoutRoundDisplayLabel("qf", "fr")).toBe("Quarts de finale");
    expect(knockoutRoundDisplayLabel("final", "en")).toBe("Final");
  });
});
