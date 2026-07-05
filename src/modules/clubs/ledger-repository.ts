import { createSupabaseServerClient } from "@/lib/supabase/server";
import { rethrowFrameworkError } from "@/lib/utils/safe-rsc";

export type ClubLedgerEntry = {
  id: string;
  amount: number;
  type: string;
  referenceType: string | null;
  description: string | null;
  createdAt: string;
};

export type ClubLedgerSummary = {
  totalCredits: number;
  bookingCredits: number;
  matchCredits: number;
  tournamentCredits: number;
  recent: ClubLedgerEntry[];
};

function mapRow(row: Record<string, unknown>): ClubLedgerEntry {
  return {
    id: String(row.id),
    amount: Number(row.amount ?? 0),
    type: String(row.type ?? ""),
    referenceType: row.reference_type != null ? String(row.reference_type) : null,
    description: row.description != null ? String(row.description) : null,
    createdAt: String(row.created_at),
  };
}

export async function fetchClubLedgerSummary(
  clubId: string,
  days = 30,
): Promise<ClubLedgerSummary> {
  const empty: ClubLedgerSummary = {
    totalCredits: 0,
    bookingCredits: 0,
    matchCredits: 0,
    tournamentCredits: 0,
    recent: [],
  };

  try {
    const supabase = await createSupabaseServerClient();
    const since = new Date();
    since.setDate(since.getDate() - days);

    const { data, error } = await supabase
      .from("kif_club_ledger")
      .select("id, amount, type, reference_type, description, created_at")
      .eq("club_id", clubId)
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      console.warn("[clubs.fetchClubLedgerSummary]", error.message);
      return empty;
    }

    const rows = (data ?? []).map((r) => mapRow(r as Record<string, unknown>));
    let bookingCredits = 0;
    let matchCredits = 0;
    let tournamentCredits = 0;

    for (const row of rows) {
      if (row.type === "credit_booking") bookingCredits += row.amount;
      else if (row.type === "credit_match") matchCredits += row.amount;
      else if (row.type === "credit_tournament") tournamentCredits += row.amount;
    }

    return {
      totalCredits: bookingCredits + matchCredits + tournamentCredits,
      bookingCredits,
      matchCredits,
      tournamentCredits,
      recent: rows.slice(0, 12),
    };
  } catch (err) {
    rethrowFrameworkError(err);
    console.warn("[clubs.fetchClubLedgerSummary] unexpected", err);
    return empty;
  }
}

export function ledgerTypeLabel(type: string, locale: string): string {
  const en = locale === "en";
  if (type === "credit_booking") return en ? "Court bookings" : "Réservations";
  if (type === "credit_match") return en ? "Open matches" : "Matchs ouverts";
  if (type === "credit_tournament") return en ? "Tournaments" : "Tournois";
  if (type === "payout") return en ? "Payout" : "Reversement";
  return en ? "Adjustment" : "Ajustement";
}
