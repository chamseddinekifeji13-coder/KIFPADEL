import { describe, it, expect } from "vitest";

import {
  buildKnockoutDisplayRounds,
  formatRoundLabel,
} from "@/domain/rules/tournament-display";

describe("tournament-display knockout", () => {
  const matches = [
    {
      id: "1",
      round: "qf",
      position: 0,
      team1Label: "A / B",
      team2Label: "C / D",
      winnerTeam: "A" as const,
      setScores: null,
    },
    {
      id: "2",
      round: "qf",
      position: 1,
      team1Label: "E / F",
      team2Label: "G / H",
      winnerTeam: "B" as const,
      setScores: null,
    },
    {
      id: "3",
      round: "semi",
      position: 0,
      team1Label: "A / B",
      team2Label: "G / H",
      winnerTeam: null,
      setScores: null,
    },
    {
      id: "4",
      round: "pool-A",
      position: 0,
      team1Label: "X / Y",
      team2Label: "Z / W",
      winnerTeam: "A" as const,
      setScores: null,
    },
  ];

  it("buildKnockoutDisplayRounds groups and orders rounds", () => {
    const rounds = buildKnockoutDisplayRounds("fr", matches);
    expect(rounds.map((r) => r.round)).toEqual(["qf", "semi"]);
    expect(rounds[0]!.label).toBe("Quarts de finale");
    expect(rounds[0]!.matches.map((m) => m.id)).toEqual(["1", "2"]);
    expect(rounds[1]!.matches.map((m) => m.id)).toEqual(["3"]);
  });

  it("formatRoundLabel uses knockout labels", () => {
    expect(formatRoundLabel("semi", "fr")).toBe("Demi-finales");
    expect(formatRoundLabel("final", "en")).toBe("Final");
    expect(formatRoundLabel("pool-A", "fr")).toBe("Poule A");
  });
});
