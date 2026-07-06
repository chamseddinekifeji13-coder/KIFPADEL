import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { playerCategoryFullLabel, normalizePlayerCategoryId } from "@/domain/rules/player-category";

export type PendingClubFederationLicense = {
  playerId: string;
  displayName: string;
  licenseNumber: string;
  category: string;
  categoryLabel: string;
  submittedAt: string | null;
  phone: string | null;
};

export async function fetchPendingFederationLicensesForClub(
  clubId: string,
  visitorPlayerIds: string[],
): Promise<PendingClubFederationLicense[]> {
  const admin = createSupabaseAdminClient();
  const uniqueVisitorIds = [...new Set(visitorPlayerIds.filter(Boolean))];

  const [mainClubRes, visitorsRes] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, display_name, phone, federation_license_number, federation_license_category, federation_license_submitted_at",
      )
      .eq("main_club_id", clubId)
      .eq("federation_license_status", "pending"),
    uniqueVisitorIds.length > 0
      ? admin
          .from("profiles")
          .select(
            "id, display_name, phone, federation_license_number, federation_license_category, federation_license_submitted_at, main_club_id",
          )
          .in("id", uniqueVisitorIds)
          .eq("federation_license_status", "pending")
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
  ]);

  const rows = [...(mainClubRes.data ?? []), ...(visitorsRes.data ?? [])];
  const seen = new Set<string>();
  const pending: PendingClubFederationLicense[] = [];

  for (const row of rows) {
    const id = String(row.id);
    if (seen.has(id)) continue;
    seen.add(id);

    const number = String(row.federation_license_number ?? "").trim();
    if (!number) continue;

    const category = normalizePlayerCategoryId(String(row.federation_license_category ?? "p25"));
    pending.push({
      playerId: id,
      displayName: String(row.display_name ?? "Joueur"),
      licenseNumber: number,
      category,
      categoryLabel: playerCategoryFullLabel(category),
      submittedAt: (row.federation_license_submitted_at as string | null) ?? null,
      phone: (row.phone as string | null) ?? null,
    });
  }

  return pending.sort((a, b) => {
    const ta = a.submittedAt ? new Date(a.submittedAt).getTime() : 0;
    const tb = b.submittedAt ? new Date(b.submittedAt).getTime() : 0;
    return tb - ta;
  });
}
