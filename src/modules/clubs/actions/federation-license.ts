"use server";

import { revalidatePath } from "next/cache";

import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { assertClubStaffCanManage } from "@/modules/clubs/actions/club-staff-guard";
import {
  clubApproveFederationLicense,
  clubRejectFederationLicense,
} from "@/modules/federation-license/service";

export async function clubApproveFederationLicenseAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const clubId = String(formData.get("club_id") ?? "").trim();
  const playerId = String(formData.get("player_id") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim() || null;

  if (!clubId || !playerId) return;

  const supabase = await createSupabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const guard = await assertClubStaffCanManage(supabase, clubId, user.id);
  if (!guard.ok) return;

  const result = await clubApproveFederationLicense(clubId, playerId, user.id, category);
  if (!result.ok) {
    console.warn("[clubApproveFederationLicenseAction]", result.code, result.error);
    return;
  }

  revalidatePath(`/${locale}/club/players`);
  revalidatePath(`/${locale}/profile`);
  revalidatePath(`/${locale}/admin/players`);
}

export async function clubRejectFederationLicenseAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const clubId = String(formData.get("club_id") ?? "").trim();
  const playerId = String(formData.get("player_id") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!clubId || !playerId || !reason) return;

  const supabase = await createSupabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const guard = await assertClubStaffCanManage(supabase, clubId, user.id);
  if (!guard.ok) return;

  const result = await clubRejectFederationLicense(clubId, playerId, user.id, reason);
  if (!result.ok) {
    console.warn("[clubRejectFederationLicenseAction]", result.code, result.error);
    return;
  }

  revalidatePath(`/${locale}/club/players`);
  revalidatePath(`/${locale}/profile`);
  revalidatePath(`/${locale}/admin/players`);
}
