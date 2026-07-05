import { createSupabaseServerClient } from "@/lib/supabase/server";
import { rethrowFrameworkError } from "@/lib/utils/safe-rsc";

export type ClubDebtRow = {
  id: string;
  clubId: string;
  clubName: string;
  playerId: string;
  playerName: string;
  reason: string;
  amountCents: number;
  currency: string;
  status: string;
  createdAt: string;
};

function mapDebt(
  row: Record<string, unknown>,
  clubName: string,
  playerName: string,
): ClubDebtRow {
  return {
    id: String(row.id),
    clubId: String(row.club_id),
    clubName,
    playerId: String(row.player_id),
    playerName,
    reason: String(row.reason ?? ""),
    amountCents: Number(row.amount_cents ?? 0),
    currency: String(row.currency ?? "TND"),
    status: String(row.status ?? "pending"),
    createdAt: String(row.created_at),
  };
}

export async function fetchPendingDebtsForPlayer(playerId: string): Promise<ClubDebtRow[]> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("club_debts")
      .select("id, club_id, player_id, reason, amount_cents, currency, status, created_at")
      .eq("player_id", playerId)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("[club-debts.fetchPendingDebtsForPlayer]", error.message);
      return [];
    }

    const clubIds = [...new Set((data ?? []).map((r) => String((r as { club_id: string }).club_id)))];
    const { data: clubs } = clubIds.length
      ? await supabase.from("clubs").select("id, name").in("id", clubIds)
      : { data: [] as { id: string; name: string }[] };
    const clubNameById = new Map((clubs ?? []).map((c) => [c.id, c.name]));

    return (data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      const clubId = String(row.club_id);
      return mapDebt(row, clubNameById.get(clubId) ?? "Club", "—");
    });
  } catch (err) {
    rethrowFrameworkError(err);
    return [];
  }
}

export async function fetchPendingDebtsForClub(clubId: string): Promise<ClubDebtRow[]> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("club_debts")
      .select("id, club_id, player_id, reason, amount_cents, currency, status, created_at")
      .eq("club_id", clubId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.warn("[club-debts.fetchPendingDebtsForClub]", error.message);
      return [];
    }

    const playerIds = [...new Set((data ?? []).map((r) => String((r as { player_id: string }).player_id)))];
    const { data: profiles } = playerIds.length
      ? await supabase.from("profiles").select("id, display_name").in("id", playerIds)
      : { data: [] as { id: string; display_name: string | null }[] };
    const nameById = new Map(
      (profiles ?? []).map((p) => [p.id, p.display_name ?? "Joueur"]),
    );

    return (data ?? []).map((r) => {
      const row = r as Record<string, unknown>;
      const playerId = String(row.player_id);
      return mapDebt(row, "—", nameById.get(playerId) ?? "Joueur");
    });
  } catch (err) {
    rethrowFrameworkError(err);
    return [];
  }
}

export function debtReasonLabel(reason: string, locale: string): string {
  const en = locale === "en";
  if (reason === "no_show") return en ? "No-show" : "Absence (no-show)";
  if (reason === "late_cancel") return en ? "Late cancellation" : "Annulation tardive";
  if (reason === "manual") return en ? "Manual charge" : "Saisie manuelle";
  return reason;
}
