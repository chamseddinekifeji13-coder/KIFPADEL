"use server";

import { revalidatePath } from "next/cache";

import { sanitizeHttpsUrl } from "@/lib/url/sanitize-https-url";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { getSuperAdminActor } from "@/modules/admin/actor";
import { insertAuditRow } from "@/modules/admin/audit-log";
import {
  countSponsorTournamentLinks,
  deleteSponsorRow,
  insertSponsorRow,
  updateSponsorPatch,
} from "@/modules/sponsors/repository";
import { uploadSponsorLogoForSponsor } from "@/modules/sponsors/actions/upload-sponsor-logo";
import { isHostedSponsorLogoUrl, SPONSOR_LOGO_BUCKET } from "@/lib/storage/sponsor-logo";

export type SponsorActionResult = { ok: true } | { ok: false; error: string };

async function removeHostedSponsorLogoAssets(
  supabase: Awaited<ReturnType<typeof createSupabaseServerActionClient>>,
  sponsorId: string,
  logoUrl: string | null,
): Promise<void> {
  if (!isHostedSponsorLogoUrl(logoUrl)) {
    return;
  }

  const prefix = `${sponsorId}`;
  const { data: files, error: listError } = await supabase.storage
    .from(SPONSOR_LOGO_BUCKET)
    .list(prefix);

  if (listError) {
    console.warn("[removeHostedSponsorLogoAssets] list failed", listError.message);
    return;
  }

  if (!files?.length) {
    return;
  }

  const paths = files.map((file) => `${prefix}/${file.name}`);
  const { error: removeError } = await supabase.storage.from(SPONSOR_LOGO_BUCKET).remove(paths);
  if (removeError) {
    console.warn("[removeHostedSponsorLogoAssets] remove failed", removeError.message);
  }
}

function parseOptionalUrl(raw: string): string | null {
  return sanitizeHttpsUrl(raw);
}

async function resolveLogoUrlFromForm(
  supabase: Awaited<ReturnType<typeof createSupabaseServerActionClient>>,
  sponsorId: string,
  formData: FormData,
  urlFromField: string | null,
): Promise<string | null> {
  const fileEntry = formData.get("logo_file");
  if (fileEntry instanceof File && fileEntry.size > 0) {
    const upload = await uploadSponsorLogoForSponsor(supabase, sponsorId, fileEntry);
    if (upload.ok) {
      return upload.logoUrl;
    }
    console.warn("[sponsors.resolveLogoUrlFromForm]", upload.error);
  }
  return urlFromField;
}
export async function adminCreateSponsorAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const name = String(formData.get("name") ?? "").trim();
  let logo_url = parseOptionalUrl(String(formData.get("logo_url") ?? ""));
  const website_url = parseOptionalUrl(String(formData.get("website_url") ?? ""));
  const positionRaw = Number(String(formData.get("position") ?? "0"));

  const supabase = await createSupabaseServerActionClient();
  const actor = await getSuperAdminActor(supabase);
  if (!actor) return;

  if (!name) return;

  const position = Number.isFinite(positionRaw) ? Math.floor(positionRaw) : 0;

  try {
    const id = await insertSponsorRow(supabase, {
      name,
      logo_url,
      website_url,
      position,
      is_active: true,
    });

    const resolvedLogoUrl = await resolveLogoUrlFromForm(supabase, id, formData, logo_url);
    if (resolvedLogoUrl && resolvedLogoUrl !== logo_url) {
      await updateSponsorPatch(supabase, { id, logo_url: resolvedLogoUrl });
      logo_url = resolvedLogoUrl;
    }

    await insertAuditRow(supabase, {
      actor_profile_id: actor.userId,
      actor_global_role: actor.globalRole,
      action: "SPONSOR_CREATE",
      target_table: "sponsors",
      target_id: id,
      metadata: { name, position, logo_url, website_url },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Échec.";
    console.warn("[adminCreateSponsorAction]", msg);
    return;
  }

  revalidatePath(`/${locale}/admin/sponsors`);
  revalidatePath(`/${locale}`);
  revalidatePath(`/${locale}/profile`);
}

export async function adminUpdateSponsorAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  let logo_url = parseOptionalUrl(String(formData.get("logo_url") ?? ""));
  const website_url = parseOptionalUrl(String(formData.get("website_url") ?? ""));
  const positionRaw = Number(String(formData.get("position") ?? "0"));

  const supabase = await createSupabaseServerActionClient();
  const actor = await getSuperAdminActor(supabase);
  if (!actor) return;

  if (!id || !name) return;

  const position = Number.isFinite(positionRaw) ? Math.floor(positionRaw) : 0;

  try {
    const resolvedLogoUrl = await resolveLogoUrlFromForm(supabase, id, formData, logo_url);
    if (resolvedLogoUrl) {
      logo_url = resolvedLogoUrl;
    }

    await updateSponsorPatch(supabase, {
      id,
      name,
      logo_url,
      website_url,
      position,
    });

    await insertAuditRow(supabase, {
      actor_profile_id: actor.userId,
      actor_global_role: actor.globalRole,
      action: "SPONSOR_UPDATE",
      target_table: "sponsors",
      target_id: id,
      metadata: { name, position, logo_url, website_url },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Échec.";
    console.warn("[adminUpdateSponsorAction]", msg);
    return;
  }

  revalidatePath(`/${locale}/admin/sponsors`);
  revalidatePath(`/${locale}`);
  revalidatePath(`/${locale}/profile`);
}

export async function adminToggleSponsorActiveAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const id = String(formData.get("id") ?? "").trim();
  const activeRaw = String(formData.get("is_active") ?? "").trim();

  const supabase = await createSupabaseServerActionClient();
  const actor = await getSuperAdminActor(supabase);
  if (!actor) return;

  if (!id) return;

  const is_active = activeRaw === "true" || activeRaw === "1";

  try {
    await updateSponsorPatch(supabase, { id, is_active });

    await insertAuditRow(supabase, {
      actor_profile_id: actor.userId,
      actor_global_role: actor.globalRole,
      action: "SPONSOR_TOGGLE_ACTIVE",
      target_table: "sponsors",
      target_id: id,
      metadata: { is_active },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Échec.";
    console.warn("[adminToggleSponsorActiveAction]", msg);
    return;
  }

  revalidatePath(`/${locale}/admin/sponsors`);
  revalidatePath(`/${locale}`);
  revalidatePath(`/${locale}/profile`);
}

export async function adminDeleteSponsorAction(input: {
  locale: string;
  id: string;
}): Promise<SponsorActionResult> {
  const locale = input.locale.trim() || "fr";
  const id = input.id.trim();

  const supabase = await createSupabaseServerActionClient();
  const actor = await getSuperAdminActor(supabase);
  if (!actor) {
    return { ok: false, error: "Accès refusé." };
  }

  if (!id) {
    return { ok: false, error: "Partenaire introuvable." };
  }

  try {
    const { data: sponsor, error: fetchError } = await supabase
      .from("sponsors")
      .select("id, name, logo_url")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return { ok: false, error: fetchError.message };
    }

    if (!sponsor) {
      return { ok: false, error: "Partenaire introuvable." };
    }

    const tournamentCount = await countSponsorTournamentLinks(supabase, id);
    if (tournamentCount > 0) {
      return {
        ok: false,
        error: `Ce partenaire est lié à ${tournamentCount} tournoi${tournamentCount > 1 ? "s" : ""}. Retirez-le des tournois avant suppression.`,
      };
    }

    await removeHostedSponsorLogoAssets(
      supabase,
      id,
      sponsor.logo_url != null ? String(sponsor.logo_url) : null,
    );
    await deleteSponsorRow(supabase, id);

    await insertAuditRow(supabase, {
      actor_profile_id: actor.userId,
      actor_global_role: actor.globalRole,
      action: "SPONSOR_DELETE",
      target_table: "sponsors",
      target_id: id,
      metadata: { name: String(sponsor.name) },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Échec.";
    console.warn("[adminDeleteSponsorAction]", msg);
    return { ok: false, error: msg };
  }

  revalidatePath(`/${locale}/admin/sponsors`);
  revalidatePath(`/${locale}`);
  revalidatePath(`/${locale}/profile`);

  return { ok: true };
}
