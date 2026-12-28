"use server";

import { revalidatePath } from "next/cache";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import type { ActionResult } from "@/modules/clubs/actions";
import {
  assertClubStaffCanManage,
  clubStaffForbiddenMessage,
} from "@/modules/clubs/actions/club-staff-guard";

const MAX_LABEL_LEN = 120;

function t(locale: string, key: "auth" | "forbidden" | "invalid" | "empty" | "long" | "fail" | "notFound" | "duplicate"): string {
  const en = locale === "en";
  switch (key) {
    case "auth":
      return en ? "You must be signed in to save." : "Vous devez être connecté pour enregistrer.";
    case "forbidden":
      return clubStaffForbiddenMessage(locale);
    case "invalid":
      return en ? "Invalid request." : "Requête invalide.";
    case "empty":
      return en ? "Enter a court name or number." : "Indiquez un nom ou un numéro de terrain.";
    case "long":
      return en ? `Use at most ${MAX_LABEL_LEN} characters.` : `Utilisez au plus ${MAX_LABEL_LEN} caractères.`;
    case "duplicate":
      return en
        ? "A court with this name already exists in this club (including inactive courts). Choose another name."
        : "Un terrain porte déjà ce nom dans ce club (y compris les terrains inactifs). Choisissez un autre nom.";
    case "notFound":
      return en ? "Court not found for this club." : "Terrain introuvable pour ce club.";
    case "fail":
    default:
      return en ? "Update failed. Try again later." : "La mise à jour a échoué. Réessayez plus tard.";
  }
}

export async function updateCourtLabelAction(formData: FormData): Promise<ActionResult> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const clubId = String(formData.get("club_id") ?? "").trim();
  const courtId = String(formData.get("court_id") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim();

  if (!clubId || !courtId) {
    return { ok: false, error: t(locale, "invalid") };
  }
  if (!label.length) {
    return { ok: false, error: t(locale, "empty") };
  }
  if (label.length > MAX_LABEL_LEN) {
    return { ok: false, error: t(locale, "long") };
  }

  const supabase = await createSupabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t(locale, "auth") };
  }

  const guard = await assertClubStaffCanManage(supabase, clubId, user.id);
  if (!guard.ok) {
    return { ok: false, error: t(locale, "forbidden") };
  }

  const adminClient = createSupabaseAdminClient();

  const { data: courtRow, error: courtSelErr } = await adminClient
    .from("courts")
    .select("id,club_id")
    .eq("id", courtId)
    .maybeSingle();

  const rowClub = courtRow?.club_id as string | undefined;
  if (courtSelErr || !rowClub || rowClub !== clubId) {
    return { ok: false, error: t(locale, "notFound") };
  }

  const { error: updateErr } = await adminClient
    .from("courts")
    .update({ label })
    .eq("id", courtId)
    .eq("club_id", clubId);

  if (updateErr) {
    if (updateErr.code === "23505") return { ok: false, error: t(locale, "duplicate") };
    console.error("[updateCourtLabelAction]", updateErr);
    return { ok: false, error: t(locale, "fail") };
  }

  revalidatePath(`/${locale}/club/courts`, "page");
  revalidatePath(`/${locale}/club/slots`, "page");
  revalidatePath(`/${locale}/club/dashboard`, "page");

  return { ok: true };
}
