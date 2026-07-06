"use server";

import { revalidatePath } from "next/cache";

import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { insertAuditRow } from "@/modules/admin/audit-log";
import { getSuperAdminActor } from "@/modules/admin/actor";
import {
  approveFederationLicense,
  rejectFederationLicense,
} from "@/modules/federation-license/service";

export async function adminApproveFederationLicenseAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const playerId = String(formData.get("player_id") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim() || null;

  if (!playerId) return;

  const supabase = await createSupabaseServerActionClient();
  const actor = await getSuperAdminActor(supabase);
  if (!actor) return;

  const result = await approveFederationLicense(playerId, actor.userId, category);
  if (!result.ok) {
    console.warn("[adminApproveFederationLicenseAction]", result.code, result.error);
    return;
  }

  await insertAuditRow(supabase, {
    actor_profile_id: actor.userId,
    actor_global_role: actor.globalRole,
    action: "FEDERATION_LICENSE_APPROVE",
    target_table: "profiles",
    target_id: playerId,
    metadata: { category },
  });

  revalidatePath(`/${locale}/admin/players`);
  revalidatePath(`/${locale}/profile`);
}

export async function adminRejectFederationLicenseAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const playerId = String(formData.get("player_id") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!playerId || !reason) return;

  const supabase = await createSupabaseServerActionClient();
  const actor = await getSuperAdminActor(supabase);
  if (!actor) return;

  const result = await rejectFederationLicense(playerId, actor.userId, reason);
  if (!result.ok) {
    console.warn("[adminRejectFederationLicenseAction]", result.code, result.error);
    return;
  }

  await insertAuditRow(supabase, {
    actor_profile_id: actor.userId,
    actor_global_role: actor.globalRole,
    action: "FEDERATION_LICENSE_REJECT",
    target_table: "profiles",
    target_id: playerId,
    metadata: { reason },
  });

  revalidatePath(`/${locale}/admin/players`);
  revalidatePath(`/${locale}/profile`);
}
