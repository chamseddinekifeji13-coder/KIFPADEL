import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { normalizePlayerCategoryId } from "@/domain/rules/player-category";
import {
  parseFederationLicenseRpcRow,
  type FederationLicenseInfo,
} from "@/modules/federation-license/types";

export async function submitFederationLicense(
  userId: string,
  licenseNumber: string,
  category: string,
): Promise<{ ok: true } | { ok: false; error: string; code?: string }> {
  const normalizedCategory = normalizePlayerCategoryId(category);
  const trimmed = licenseNumber.trim();

  if (trimmed.length < 4) {
    return { ok: false, error: "Numéro de licence invalide.", code: "INVALID_INPUT" };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("submit_federation_license", {
    p_user_id: userId,
    p_license_number: trimmed,
    p_category: normalizedCategory,
  });

  if (error) {
    console.error("[submitFederationLicense] rpc failed", error.message);
    return { ok: false, error: "Envoi impossible. Réessayez.", code: "SERVER_ERROR" };
  }

  const row = parseFederationLicenseRpcRow(data);
  if (!row?.ok) {
    const code = row?.error_code ?? "SERVER_ERROR";
    const messages: Record<string, string> = {
      LICENSE_IN_USE: "Ce numéro de licence est déjà validé sur un autre compte.",
      ALREADY_VERIFIED: "Votre licence est déjà validée.",
      INVALID_CATEGORY: "Catégorie invalide.",
      INVALID_INPUT: "Numéro de licence invalide.",
    };
    return {
      ok: false,
      error: messages[code] ?? row?.error_message ?? "Envoi impossible. Réessayez.",
      code,
    };
  }

  return { ok: true };
}

export async function approveFederationLicense(
  playerId: string,
  verifiedBy: string,
  category?: string | null,
): Promise<{ ok: true } | { ok: false; error: string; code?: string }> {
  const admin = createSupabaseAdminClient();
  const normalizedCategory = category ? normalizePlayerCategoryId(category) : null;

  const { data, error } = await admin.rpc("approve_federation_license", {
    p_player_id: playerId,
    p_verified_by: verifiedBy,
    p_category: normalizedCategory,
  });

  if (error) {
    console.error("[approveFederationLicense] rpc failed", error.message);
    return { ok: false, error: "Validation impossible.", code: "SERVER_ERROR" };
  }

  const row = parseFederationLicenseRpcRow(data);
  if (!row?.ok) {
    const code = row?.error_code ?? "SERVER_ERROR";
    const messages: Record<string, string> = {
      LICENSE_IN_USE: "Ce numéro est déjà validé sur un autre compte.",
      NO_SUBMISSION: "Aucune licence déclarée.",
      FORBIDDEN: "Action non autorisée.",
    };
    return {
      ok: false,
      error: messages[code] ?? row?.error_message ?? "Validation impossible.",
      code,
    };
  }

  return { ok: true };
}

export async function rejectFederationLicense(
  playerId: string,
  verifiedBy: string,
  reason: string,
): Promise<{ ok: true } | { ok: false; error: string; code?: string }> {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return { ok: false, error: "Indiquez un motif de refus.", code: "INVALID_INPUT" };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("reject_federation_license", {
    p_player_id: playerId,
    p_verified_by: verifiedBy,
    p_reason: trimmedReason,
  });

  if (error) {
    console.error("[rejectFederationLicense] rpc failed", error.message);
    return { ok: false, error: "Refus impossible.", code: "SERVER_ERROR" };
  }

  const row = parseFederationLicenseRpcRow(data);
  if (!row?.ok) {
    return {
      ok: false,
      error: row?.error_message ?? "Refus impossible.",
      code: row?.error_code ?? "SERVER_ERROR",
    };
  }

  return { ok: true };
}

export async function clubApproveFederationLicense(
  clubId: string,
  playerId: string,
  verifiedBy: string,
  category?: string | null,
): Promise<{ ok: true } | { ok: false; error: string; code?: string }> {
  const admin = createSupabaseAdminClient();
  const normalizedCategory = category ? normalizePlayerCategoryId(category) : null;

  const { data, error } = await admin.rpc("club_approve_federation_license", {
    p_club_id: clubId,
    p_player_id: playerId,
    p_verified_by: verifiedBy,
    p_category: normalizedCategory,
  });

  if (error) {
    console.error("[clubApproveFederationLicense] rpc failed", error.message);
    return { ok: false, error: "Validation impossible.", code: "SERVER_ERROR" };
  }

  const row = parseFederationLicenseRpcRow(data);
  if (!row?.ok) {
    const code = row?.error_code ?? "SERVER_ERROR";
    const messages: Record<string, string> = {
      LICENSE_IN_USE: "Ce numéro est déjà validé sur un autre compte.",
      NO_SUBMISSION: "Aucune licence déclarée.",
      FORBIDDEN: "Action non autorisée pour ce club.",
      PLAYER_NOT_LINKED: "Ce joueur n'est pas rattaché à votre club.",
      NOT_PENDING: "Aucune demande en attente.",
    };
    return {
      ok: false,
      error: messages[code] ?? row?.error_message ?? "Validation impossible.",
      code,
    };
  }

  return { ok: true };
}

export async function clubRejectFederationLicense(
  clubId: string,
  playerId: string,
  verifiedBy: string,
  reason: string,
): Promise<{ ok: true } | { ok: false; error: string; code?: string }> {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return { ok: false, error: "Indiquez un motif de refus.", code: "INVALID_INPUT" };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.rpc("club_reject_federation_license", {
    p_club_id: clubId,
    p_player_id: playerId,
    p_verified_by: verifiedBy,
    p_reason: trimmedReason,
  });

  if (error) {
    console.error("[clubRejectFederationLicense] rpc failed", error.message);
    return { ok: false, error: "Refus impossible.", code: "SERVER_ERROR" };
  }

  const row = parseFederationLicenseRpcRow(data);
  if (!row?.ok) {
    const code = row?.error_code ?? "SERVER_ERROR";
    const messages: Record<string, string> = {
      FORBIDDEN: "Action non autorisée pour ce club.",
      PLAYER_NOT_LINKED: "Ce joueur n'est pas rattaché à votre club.",
      NOT_PENDING: "Aucune demande en attente.",
    };
    return {
      ok: false,
      error: messages[code] ?? row?.error_message ?? "Refus impossible.",
      code,
    };
  }

  return { ok: true };
}

export function mapFederationLicenseRow(row: {
  federation_license_number?: string | null;
  federation_license_category?: string | null;
  federation_license_status?: string | null;
  federation_license_submitted_at?: string | null;
  federation_license_verified_at?: string | null;
  federation_license_rejection_reason?: string | null;
}): FederationLicenseInfo {
  const status = row.federation_license_status;
  const normalizedStatus =
    status === "pending" || status === "verified" || status === "rejected" ? status : null;

  return {
    number: row.federation_license_number ?? null,
    category: row.federation_license_category ?? null,
    status: normalizedStatus,
    submittedAt: row.federation_license_submitted_at ?? null,
    verifiedAt: row.federation_license_verified_at ?? null,
    rejectionReason: row.federation_license_rejection_reason ?? null,
  };
}
