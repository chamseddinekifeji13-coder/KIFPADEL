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

export function debtReasonLabel(reason: string, locale: string): string {
  const en = locale === "en";
  if (reason === "no_show") return en ? "No-show" : "Absence (no-show)";
  if (reason === "late_cancel") return en ? "Late cancellation" : "Annulation tardive";
  if (reason === "manual") return en ? "Manual charge" : "Saisie manuelle";
  return reason;
}
