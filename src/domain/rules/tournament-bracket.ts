/**
 * Knockout bracket helpers (multi-round).
 */

/** True iff n is a power of 2 and n >= 2. */
export function isPowerOfTwoTeamCount(n: number): boolean {
  if (n < 2 || !Number.isInteger(n)) return false;
  return (n & (n - 1)) === 0;
}

/**
 * First knockout round label from number of teams at start of bracket.
 * e.g. 16 -> r16, 8 -> qf, 4 -> semi, 2 -> final
 */
export function knockoutRoundLabel(teamCount: number): string {
  if (teamCount === 32) return "r32";
  if (teamCount >= 16) return "r16";
  if (teamCount === 8) return "qf";
  if (teamCount === 4) return "semi";
  if (teamCount === 2) return "final";
  return `r${teamCount}`;
}

/** Team count at the start of a named knockout round. */
export function knockoutTeamCountForRound(round: string): number | null {
  if (round === "r32") return 32;
  if (round === "r16") return 16;
  if (round === "qf") return 8;
  if (round === "semi") return 4;
  if (round === "final") return 2;
  const m = round.match(/^r(\d+)$/);
  if (m) {
    const n = Number(m[1]);
    return Number.isFinite(n) && n >= 2 ? n : null;
  }
  return null;
}

/** Next round label after `currentRound`, or null after the final. */
export function knockoutNextRoundLabel(currentRound: string): string | null {
  const teamCount = knockoutTeamCountForRound(currentRound);
  if (!teamCount || teamCount <= 2) return null;
  return knockoutRoundLabel(teamCount / 2);
}

export function isKnockoutBracketRound(round: string): boolean {
  if (round === "qf" || round === "semi" || round === "final") return true;
  return /^r\d+$/.test(round);
}

export function knockoutRoundDisplayLabel(round: string, locale: string): string {
  const en = locale === "en";
  if (round === "qf") return en ? "Quarter-finals" : "Quarts de finale";
  if (round === "semi") return en ? "Semi-finals" : "Demi-finales";
  if (round === "final") return en ? "Final" : "Finale";
  if (round === "r16") return en ? "Round of 16" : "8es de finale";
  if (round === "r32") return en ? "Round of 32" : "16es de finale";
  const m = round.match(/^r(\d+)$/);
  if (m) return en ? `Round of ${m[1]}` : `Tour ${m[1]}`;
  return round;
}

export type KnockoutMatchResult = {
  position: number;
  team1EntryId: string | null;
  team2EntryId: string | null;
  winnerTeam: "A" | "B" | null;
};

export function knockoutWinnerEntryId(match: KnockoutMatchResult): string | null {
  if (!match.winnerTeam) return null;
  return match.winnerTeam === "A" ? match.team1EntryId : match.team2EntryId;
}

/**
 * Pair winners of adjacent matches (pos 0+1, 2+3, …) for the next round.
 */
export function nextKnockoutRoundPairings(
  roundMatches: KnockoutMatchResult[],
):
  | { ok: true; pairs: [string, string][] }
  | { ok: false; reason: "incomplete_round" | "invalid_match_count" } {
  const sorted = [...roundMatches].sort((a, b) => a.position - b.position);
  if (sorted.length < 2 || sorted.length % 2 !== 0) {
    return { ok: false, reason: "invalid_match_count" };
  }

  const winners: string[] = [];
  for (const m of sorted) {
    const winnerId = knockoutWinnerEntryId(m);
    if (!winnerId) {
      return { ok: false, reason: "incomplete_round" };
    }
    winners.push(winnerId);
  }

  const pairs: [string, string][] = [];
  for (let i = 0; i < winners.length; i += 2) {
    pairs.push([winners[i]!, winners[i + 1]!]);
  }
  return { ok: true, pairs };
}

/**
 * Standard seeding: (1 vs n), (2 vs n-1), … using 1-based seed indices into ordered entries.
 * Returns pairs of indices into the sorted entries array (by strength).
 */
export function firstKnockoutPairingIndices(teamCount: number): [number, number][] {
  if (!isPowerOfTwoTeamCount(teamCount)) {
    throw new Error("Team count must be a power of 2 (V1).");
  }
  const half = teamCount / 2;
  const pairs: [number, number][] = [];
  for (let i = 0; i < half; i += 1) {
    pairs.push([i, teamCount - 1 - i]);
  }
  return pairs;
}

export type KnockoutAdvanceMatchRow = KnockoutMatchResult & {
  round: string;
  category: string | null;
};

/**
 * Finds a knockout round where all matches have winners and the next round is not yet generated.
 */
export function findKnockoutRoundReadyToAdvance(
  matches: KnockoutAdvanceMatchRow[],
  category: string | null,
): { currentRound: string; nextRound: string } | null {
  const catMatches = matches.filter(
    (m) => isKnockoutBracketRound(m.round) && (m.category ?? null) === category,
  );
  if (catMatches.length === 0) return null;

  const byRound = new Map<string, KnockoutMatchResult[]>();
  for (const m of catMatches) {
    const bucket = byRound.get(m.round) ?? [];
    bucket.push(m);
    byRound.set(m.round, bucket);
  }

  const rounds = [...byRound.keys()].sort(
    (a, b) => (knockoutTeamCountForRound(b) ?? 0) - (knockoutTeamCountForRound(a) ?? 0),
  );

  for (const round of rounds) {
    const nextRound = knockoutNextRoundLabel(round);
    if (!nextRound) continue;

    if (catMatches.some((m) => m.round === nextRound)) continue;

    const pairing = nextKnockoutRoundPairings(byRound.get(round) ?? []);
    if (pairing.ok) {
      return { currentRound: round, nextRound };
    }
  }

  return null;
}

/** True when every category bracket has a decided final and no pending advancement. */
export function isKnockoutTournamentComplete(
  matches: KnockoutAdvanceMatchRow[],
  categories: (string | null)[],
): boolean {
  for (const category of categories) {
    const catMatches = matches.filter(
      (m) => isKnockoutBracketRound(m.round) && (m.category ?? null) === category,
    );
    if (catMatches.length === 0) continue;

    if (findKnockoutRoundReadyToAdvance(matches, category)) {
      return false;
    }

    const finals = catMatches.filter((m) => m.round === "final");
    if (finals.length === 0 || !finals.every((m) => m.winnerTeam)) {
      return false;
    }
  }
  return categories.some((category) =>
    matches.some(
      (m) => isKnockoutBracketRound(m.round) && (m.category ?? null) === category,
    ),
  );
}
