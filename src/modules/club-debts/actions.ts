"use server";

import { revalidatePath } from "next/cache";

import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { clubService } from "@/modules/clubs/service";
import { getSuperAdminActor } from "@/modules/admin/actor";

export type DebtActionResult = { ok: true } | { ok: false; error: string };

export type PayDebtResult =
  | { ok: true; newBalance: number }
  | { ok: false; error: string; code?: string };

export async function payClubDebtAction(input: {
  locale: string;
  debtId: string;
}): Promise<PayDebtResult> {
  const loc = input.locale?.trim() || "fr";
  const debtId = input.debtId?.trim();
  if (!debtId) {
    return { ok: false, error: "Données invalides.", code: "INVALID_INPUT" };
  }

  const supabase = await createSupabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Connexion requise.", code: "UNAUTHORIZED" };

  const { data, error } = await supabase.rpc("settle_club_debt_atomic", {
    p_debt_id: debtId,
  });

  if (error) {
    console.error("[payClubDebtAction]", error.message);
    return { ok: false, error: "Impossible de régler la dette pour le moment." };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const ok = Boolean((row as { ok?: boolean } | null)?.ok);
  if (!ok) {
    const code = String((row as { error_code?: string } | null)?.error_code ?? "");
    const message = String((row as { error_message?: string } | null)?.error_message ?? "");
    return { ok: false, error: message || "Paiement refusé.", code: code || undefined };
  }

  const newBalance = Number((row as { new_balance?: number } | null)?.new_balance ?? 0);

  revalidatePath(`/${loc}/profile`);
  revalidatePath(`/${loc}/profile/wallet`);
  revalidatePath(`/${loc}/bookings`);
  revalidatePath(`/${loc}/book`);
  return { ok: true, newBalance };
}

export async function settleClubDebtAction(input: {
  locale: string;
  debtId: string;
  status: "paid" | "waived";
}): Promise<DebtActionResult> {
  const loc = input.locale?.trim() || "fr";
  const debtId = input.debtId?.trim();
  if (!debtId || (input.status !== "paid" && input.status !== "waived")) {
    return { ok: false, error: "Données invalides." };
  }

  const supabase = await createSupabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Connexion requise." };

  const { data: debt, error: debtErr } = await supabase
    .from("club_debts")
    .select("id, club_id, status")
    .eq("id", debtId)
    .maybeSingle();

  if (debtErr || !debt) {
    return { ok: false, error: "Dette introuvable." };
  }

  const clubId = String((debt as { club_id: string }).club_id);
  const managed = await clubService.getManagedClub(user.id);
  const actor = await getSuperAdminActor(supabase);
  if (!actor && (!managed || managed.id !== clubId)) {
    return { ok: false, error: "Accès club refusé." };
  }

  if ((debt as { status: string }).status !== "pending") {
    return { ok: false, error: "Cette dette est déjà traitée." };
  }

  const { error: updErr } = await supabase
    .from("club_debts")
    .update({
      status: input.status,
      settled_at: new Date().toISOString(),
    })
    .eq("id", debtId);

  if (updErr) {
    return { ok: false, error: updErr.message };
  }

  revalidatePath(`/${loc}/club/players`);
  revalidatePath(`/${loc}/club/dashboard`);
  revalidatePath(`/${loc}/profile`);
  revalidatePath(`/${loc}/bookings`);
  return { ok: true };
}
