"use server";

import { revalidatePath } from "next/cache";

import {
  canCreatorUseMatchGenderType,
  canJoinMatchByGenderRules,
  isValidTeamCompositionAfterJoin,
} from "@/domain/rules/match-gender";
import { normalizePaymentMethodForWallet } from "@/domain/rules/kif-wallet";
import {
  isActiveMatchParticipantRow,
  isMatchStarted,
  resolveViewerParticipationPhase,
} from "@/domain/rules/match-participant";
import {
  DEFAULT_COURT_PLAYER_PRICE_DT,
  resolveCourtPlayerPrice,
} from "@/domain/rules/court-pricing";
import type { Gender, MatchGenderType } from "@/domain/types/core";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { requireActionUser } from "@/lib/supabase/action-auth";
import {
  assertNotSuspended,
  isPlayerAccessError,
} from "@/modules/compliance/player-access";
import type { SupabaseClient } from "@supabase/supabase-js";

export type CreateOpenMatchResult =
  | { ok: true; matchId: string }
  | { ok: false; error: string };

export type CreateMatchFromBookingResult =
  | { ok: true; matchId: string; created: boolean }
  | { ok: false; error: string };

export type JoinOpenMatchResult =
  | { ok: true; team: "A" | "B"; status: "pending" }
  | { ok: false; error: string };

export type ConfirmMatchParticipationResult = { ok: true } | { ok: false; error: string };

export type DeclineMatchParticipationResult = { ok: true } | { ok: false; error: string };

const DEFAULT_PRICE_PER_PLAYER = 0;
/** Durée padel classique, pour colonne ends_at si présente. */
const MATCH_DURATION_MS = 90 * 60 * 1000;

function normalizeMatchSharePrice(raw: unknown): number {
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) {
    return Math.round(n * 100) / 100;
  }
  return DEFAULT_COURT_PLAYER_PRICE_DT;
}

async function getActionUser(supabase: SupabaseClient) {
  return requireActionUser(supabase);
}

function parseMatchGenderType(raw: string | null | undefined): MatchGenderType {
  if (raw === "men_only" || raw === "women_only" || raw === "mixed" || raw === "all") {
    return raw;
  }
  return "all";
}

/**
 * Crée un match ouvert pour l'utilisateur connecté.
 * Enregistre `match_gender_type` et ajoute le créateur en équipe A dans `match_participants`.
 */
export async function createOpenMatchAction(input: {
  locale: string;
  clubId: string;
  startsAtIso: string;
  matchGenderType: MatchGenderType;
}): Promise<CreateOpenMatchResult> {
  const { locale, clubId, startsAtIso, matchGenderType } = input;
  const loc = locale?.trim() || "fr";

  if (!clubId?.trim() || !startsAtIso?.trim()) {
    return { ok: false, error: "Données incomplètes." };
  }

  const supabase = await createSupabaseServerActionClient();
  const auth = await getActionUser(supabase);

  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const user = auth.user;

  try {
    await assertNotSuspended(supabase, user.id);
  } catch (e) {
    if (isPlayerAccessError(e)) {
      return { ok: false, error: e.message };
    }
    throw e;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("gender")
    .eq("id", user.id)
    .maybeSingle();

  const creatorGender =
    profile?.gender === "male" || profile?.gender === "female" ? profile.gender : null;

  if (!canCreatorUseMatchGenderType(creatorGender, matchGenderType)) {
    return {
      ok: false,
      error:
        "Ce type de match n'est pas compatible avec ton profil (genre requis ou incohérent).",
    };
  }

  const startsAt = new Date(startsAtIso);
  if (Number.isNaN(startsAt.getTime())) {
    return { ok: false, error: "Date ou heure invalides." };
  }

  if (startsAt.getTime() < Date.now() - 30_000) {
    return { ok: false, error: "Choisis un créneau dans le futur." };
  }

  const endsAtIso = new Date(startsAt.getTime() + MATCH_DURATION_MS).toISOString();

  const { data: court } = await supabase
    .from("courts")
    .select("id, price_per_player, price_per_slot")
    .eq("club_id", clubId)
    .limit(1)
    .maybeSingle();

  const pricePerPlayer = normalizeMatchSharePrice(
    court != null ? resolveCourtPlayerPrice(court) : DEFAULT_PRICE_PER_PLAYER,
  );

  const base = {
    club_id: clubId,
    created_by: user.id,
    starts_at: startsAt.toISOString(),
    status: "open" as const,
    match_gender_type: matchGenderType,
  };

  // Important: always try payloads WITH price first to avoid persisting 0 DT.
  const attempts: Record<string, unknown>[] = [
    { ...base, price_per_player: pricePerPlayer },
    {
      ...base,
      price_per_player: pricePerPlayer,
      ends_at: endsAtIso,
    },
    { ...base, ends_at: endsAtIso },
    { ...base },
  ];

  if (court?.id) {
    attempts.push(
      { ...base, court_id: court.id, price_per_player: pricePerPlayer },
      {
        ...base,
        court_id: court.id,
        price_per_player: pricePerPlayer,
        ends_at: endsAtIso,
      },
      { ...base, court_id: court.id, ends_at: endsAtIso },
      { ...base, court_id: court.id },
    );
  }

  const seen = new Set<string>();
  let lastMessage = "Impossible de créer le match.";
  let createdId: string | null = null;

  for (const payload of attempts) {
    const key = JSON.stringify(payload);
    if (seen.has(key)) continue;
    seen.add(key);

    const { data: row, error } = await supabase
      .from("matches")
      .insert(payload)
      .select("id")
      .single();

    if (!error && row?.id) {
      createdId = row.id as string;
      break;
    }

    if (error?.message) {
      lastMessage = error.message;
    }
  }

  if (!createdId) {
    const hint =
      !court?.id && /court_id|null value .*court/i.test(lastMessage)
        ? " Ce club n'a pas de terrain configuré ou tu n'y as pas accès."
        : "";
    return { ok: false, error: `${lastMessage}${hint}` };
  }

  const { error: partError } = await supabase.from("match_participants").insert({
    match_id: createdId,
    player_id: user.id,
    team: "A",
    status: "pending",
    share_price: normalizeMatchSharePrice(pricePerPlayer),
  });

  if (partError) {
    const raw = (partError.message ?? "").toLowerCase();
    if (
      raw.includes("invalid input value for enum match_status") &&
      raw.includes("played")
    ) {
      return {
        ok: false,
        error:
          "Match créé, mais la base n'est pas à jour (statut de match manquant). L'administrateur doit appliquer les dernières migrations Supabase.",
      };
    }
    return {
      ok: false,
      error: `Match créé mais inscription sur le terrain A a échoué : ${partError.message}`,
    };
  }

  revalidatePath(`/${loc}/play-now`);
  revalidatePath(`/${loc}/matches/${createdId}`);
  return { ok: true, matchId: createdId };
}

/**
 * Crée (ou récupère) un match ouvert lié à une réservation du joueur connecté.
 */
export async function createMatchFromBookingAction(input: {
  locale: string;
  bookingId: string;
  matchGenderType?: MatchGenderType;
}): Promise<CreateMatchFromBookingResult> {
  const loc = input.locale?.trim() || "fr";
  const bookingId = input.bookingId?.trim();
  const matchGenderType = input.matchGenderType ?? "all";

  if (!bookingId) {
    return { ok: false, error: "Réservation introuvable." };
  }

  const supabase = await createSupabaseServerActionClient();
  const auth = await getActionUser(supabase);

  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const user = auth.user;

  try {
    await assertNotSuspended(supabase, user.id);
  } catch (e) {
    if (isPlayerAccessError(e)) {
      return { ok: false, error: e.message };
    }
    throw e;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("gender")
    .eq("id", user.id)
    .maybeSingle();

  const creatorGender =
    profile?.gender === "male" || profile?.gender === "female" ? profile.gender : null;

  if (!canCreatorUseMatchGenderType(creatorGender, matchGenderType)) {
    return {
      ok: false,
      error:
        "Ce type de match n'est pas compatible avec ton profil (genre requis ou incohérent).",
    };
  }

  const { data: existing } = await supabase
    .from("matches")
    .select("id")
    .eq("booking_id", bookingId)
    .maybeSingle();

  const hadExisting = Boolean(existing?.id);

  const { data: rpcRows, error: rpcError } = await supabase.rpc("create_match_from_booking", {
    p_booking_id: bookingId,
    p_match_gender_type: matchGenderType,
  });

  if (rpcError) {
    return { ok: false, error: rpcError.message || "Impossible de créer le match." };
  }

  const rpc = (Array.isArray(rpcRows) ? rpcRows[0] : rpcRows) as {
    ok?: boolean;
    match_id?: string;
    error_code?: string;
    error_message?: string;
  } | null;

  if (!rpc?.ok || !rpc.match_id) {
    return {
      ok: false,
      error: rpc?.error_message || "Impossible de créer le match pour cette réservation.",
    };
  }

  const matchId = String(rpc.match_id);

  revalidatePath(`/${loc}/bookings`);
  revalidatePath(`/${loc}/bookings/${bookingId}/invites`);
  revalidatePath(`/${loc}/play-now`);
  revalidatePath(`/${loc}/matches/${matchId}`);

  return { ok: true, matchId, created: !hadExisting };
}

/**
 * Rejoindre un match ouvert (équipe A ou B). Validation serveur genre + composition.
 */
export async function joinOpenMatchAction(input: {
  locale: string;
  matchId: string;
  team: "A" | "B";
}): Promise<JoinOpenMatchResult> {
  const loc = input.locale?.trim() || "fr";
  const { matchId, team } = input;

  if (!matchId?.trim() || (team !== "A" && team !== "B")) {
    return { ok: false, error: "Données invalides." };
  }

  const supabase = await createSupabaseServerActionClient();
  const auth = await getActionUser(supabase);

  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const user = auth.user;

  try {
    await assertNotSuspended(supabase, user.id);
  } catch (e) {
    if (isPlayerAccessError(e)) {
      return { ok: false, error: e.message };
    }
    throw e;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("gender")
    .eq("id", user.id)
    .maybeSingle();

  const viewerGender: Gender | null =
    profile?.gender === "male" || profile?.gender === "female" ? profile.gender : null;

  const { data: match, error: matchError } = await supabase
    .from("matches")
    .select("id, status, match_gender_type, price_per_player, starts_at")
    .eq("id", matchId)
    .maybeSingle();

  if (matchError || !match) {
    return { ok: false, error: "Match introuvable." };
  }

  if (match.status !== "open") {
    return { ok: false, error: "Ce match n'est plus ouvert." };
  }

  if (isMatchStarted(match.starts_at as string)) {
    return { ok: false, error: "Ce match a déjà commencé — inscription fermée." };
  }

  const matchType = parseMatchGenderType(match.match_gender_type as string);

  if (!canJoinMatchByGenderRules(viewerGender, matchType)) {
    return {
      ok: false,
      error:
        "Tu ne peux pas rejoindre ce type de match (complète ton genre sur le profil ou choisis un autre match).",
    };
  }

  const { data: participantRows, error: participantsError } = await supabase
    .from("match_participants")
    .select("player_id, team, status, payment_method, share_price")
    .eq("match_id", matchId);

  if (participantsError) {
    return { ok: false, error: "Impossible de lire les participants du match." };
  }

  const participants = (participantRows ?? []) as {
    player_id: string;
    team: string;
    status?: string | null;
    payment_method?: string | null;
    share_price?: number | string | null;
  }[];
  const activeParticipants = participants.filter((p) => isActiveMatchParticipantRow(p));

  if (activeParticipants.some((p) => p.player_id === user.id)) {
    return { ok: false, error: "Tu es déjà inscrit sur ce match." };
  }

  if (activeParticipants.length >= 4) {
    return { ok: false, error: "Le match est complet." };
  }

  const teamMembers = activeParticipants.filter((p) => p.team === team);
  if (teamMembers.length >= 2) {
    return { ok: false, error: "Cette équipe est complète." };
  }

  const { data: genderRows, error: rpcError } = await supabase.rpc("match_participant_genders", {
    p_match_id: matchId,
  });

  if (rpcError) {
    return { ok: false, error: "Impossible de vérifier la composition du match." };
  }

  const genderByPlayer = new Map<string, Gender | null>();
  for (const row of (genderRows ?? []) as { player_id: string; gender: string | null }[]) {
    if (row.gender === "male" || row.gender === "female") {
      genderByPlayer.set(row.player_id, row.gender);
    } else {
      genderByPlayer.set(row.player_id, null);
    }
  }

  const existingTeamGenders = teamMembers.map((m) => genderByPlayer.get(m.player_id) ?? null);

  if (matchType !== "all" && existingTeamGenders.some((g) => g === null)) {
    return {
      ok: false,
      error:
        "Un joueur sur cette équipe n'a pas indiqué son genre : impossible de valider le match pour le moment.",
    };
  }

  if (
    !isValidTeamCompositionAfterJoin({
      existingTeamGenders,
      newPlayerGender: viewerGender,
      matchType,
    })
  ) {
    return {
      ok: false,
      error: "Impossible de rejoindre cette équipe : la composition genre ne respecte pas les règles du match.",
    };
  }

  const participantShareFallback =
    participants.find((p) => Number.isFinite(Number(p.share_price)) && Number(p.share_price) > 0)?.share_price ??
    null;
  const sharePrice = normalizeMatchSharePrice(participantShareFallback ?? match.price_per_player);

  const { error: insError } = await supabase.from("match_participants").insert({
    match_id: matchId,
    player_id: user.id,
    team,
    status: "pending",
    share_price: sharePrice,
  });

  if (insError) {
    return { ok: false, error: insError.message || "Inscription refusée." };
  }

  revalidatePath(`/${loc}/play-now`);
  revalidatePath(`/${loc}/matches/${matchId}`);
  return { ok: true, team, status: "pending" };
}

/**
 * Change d'équipe tant que la participation est en attente de confirmation.
 */
export async function switchMatchTeamAction(input: {
  locale: string;
  matchId: string;
  team: "A" | "B";
}): Promise<JoinOpenMatchResult> {
  const loc = input.locale?.trim() || "fr";
  const { matchId, team } = input;

  if (!matchId?.trim() || (team !== "A" && team !== "B")) {
    return { ok: false, error: "Données invalides." };
  }

  const supabase = await createSupabaseServerActionClient();
  const auth = await getActionUser(supabase);

  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const user = auth.user;

  try {
    await assertNotSuspended(supabase, user.id);
  } catch (e) {
    if (isPlayerAccessError(e)) {
      return { ok: false, error: e.message };
    }
    throw e;
  }

  const { data: myRow, error: myRowError } = await supabase
    .from("match_participants")
    .select("team, status, payment_method")
    .eq("match_id", matchId)
    .eq("player_id", user.id)
    .maybeSingle();

  if (myRowError || !myRow) {
    return { ok: false, error: "Participation introuvable." };
  }

  const phase = resolveViewerParticipationPhase({
    player_id: user.id,
    team: String(myRow.team ?? ""),
    status: myRow.status as string,
    payment_method: myRow.payment_method as string,
  });

  if (phase === "confirmed") {
    return { ok: false, error: "Participation déjà confirmée — impossible de changer d'équipe." };
  }
  if (phase !== "pending") {
    return { ok: false, error: "Rejoins d'abord le match pour choisir une équipe." };
  }

  const currentTeam = myRow.team === "A" || myRow.team === "B" ? myRow.team : null;
  if (currentTeam === team) {
    return { ok: true, team, status: "pending" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("gender")
    .eq("id", user.id)
    .maybeSingle();

  const viewerGender: Gender | null =
    profile?.gender === "male" || profile?.gender === "female" ? profile.gender : null;

  const { data: match, error: matchError } = await supabase
    .from("matches")
    .select("id, status, match_gender_type, starts_at")
    .eq("id", matchId)
    .maybeSingle();

  if (matchError || !match) {
    return { ok: false, error: "Match introuvable." };
  }

  if (match.status !== "open") {
    return { ok: false, error: "Ce match n'est plus ouvert." };
  }

  if (isMatchStarted(match.starts_at as string)) {
    return {
      ok: false,
      error: "Ce match a déjà commencé — changement d'équipe impossible.",
    };
  }

  const matchType = parseMatchGenderType(match.match_gender_type as string);

  const { data: participantRows, error: participantsError } = await supabase
    .from("match_participants")
    .select("player_id, team, status, payment_method")
    .eq("match_id", matchId);

  if (participantsError) {
    return { ok: false, error: "Impossible de lire les participants du match." };
  }

  const participants = (participantRows ?? []) as {
    player_id: string;
    team: string;
    status?: string | null;
    payment_method?: string | null;
  }[];
  const activeParticipants = participants.filter((p) => isActiveMatchParticipantRow(p));
  const teamMembers = activeParticipants.filter((p) => p.team === team);

  if (teamMembers.length >= 2) {
    return { ok: false, error: "Cette équipe est complète." };
  }

  const { data: genderRows, error: rpcError } = await supabase.rpc("match_participant_genders", {
    p_match_id: matchId,
  });

  if (rpcError) {
    return { ok: false, error: "Impossible de vérifier la composition du match." };
  }

  const genderByPlayer = new Map<string, Gender | null>();
  for (const row of (genderRows ?? []) as { player_id: string; gender: string | null }[]) {
    if (row.gender === "male" || row.gender === "female") {
      genderByPlayer.set(row.player_id, row.gender);
    } else {
      genderByPlayer.set(row.player_id, null);
    }
  }

  const existingTeamGenders = teamMembers.map((m) => genderByPlayer.get(m.player_id) ?? null);

  if (matchType !== "all" && existingTeamGenders.some((g) => g === null)) {
    return {
      ok: false,
      error:
        "Un joueur sur cette équipe n'a pas indiqué son genre : impossible de valider le match pour le moment.",
    };
  }

  if (
    !isValidTeamCompositionAfterJoin({
      existingTeamGenders,
      newPlayerGender: viewerGender,
      matchType,
    })
  ) {
    return {
      ok: false,
      error: "Impossible de rejoindre cette équipe : la composition genre ne respecte pas les règles du match.",
    };
  }

  const { error: updateError } = await supabase
    .from("match_participants")
    .update({ team })
    .eq("match_id", matchId)
    .eq("player_id", user.id)
    .eq("status", "pending");

  if (updateError) {
    return { ok: false, error: updateError.message || "Changement d'équipe refusé." };
  }

  revalidatePath(`/${loc}/play-now`);
  revalidatePath(`/${loc}/matches/${matchId}`);
  return { ok: true, team, status: "pending" };
}

/**
 * Confirme la participation après engagement de paiement envers le club.
 */
export async function confirmMatchParticipationAction(input: {
  locale: string;
  matchId: string;
  paymentMethod: "wallet" | "on_site" | "online";
  paymentCommitment: boolean;
}): Promise<ConfirmMatchParticipationResult> {
  const loc = input.locale?.trim() || "fr";
  const matchId = input.matchId?.trim();
  const paymentMethod = normalizePaymentMethodForWallet(input.paymentMethod);

  if (!matchId || (paymentMethod !== "wallet" && paymentMethod !== "on_site")) {
    return { ok: false, error: "Données invalides." };
  }

  if (!input.paymentCommitment) {
    return { ok: false, error: "Tu dois confirmer ton engagement de paiement envers le club." };
  }

  const supabase = await createSupabaseServerActionClient();
  const auth = await getActionUser(supabase);

  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const user = auth.user;

  try {
    await assertNotSuspended(supabase, user.id);
  } catch (e) {
    if (isPlayerAccessError(e)) {
      return { ok: false, error: e.message };
    }
    throw e;
  }

  if (paymentMethod === "wallet") {
    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "confirm_match_participation_kif",
      {
        p_match_id: matchId,
        p_payment_commitment: true,
      },
    );

    if (rpcError) {
      return { ok: false, error: rpcError.message || "Débit Jetons KIF impossible." };
    }

    const rpc = (Array.isArray(rpcRows) ? rpcRows[0] : rpcRows) as {
      ok?: boolean;
      error_code?: string;
      error_message?: string;
    } | null;

    if (!rpc?.ok) {
      if (rpc?.error_code === "INSUFFICIENT_BALANCE") {
        return {
          ok: false,
          error: "Solde Jetons KIF insuffisant. Recharge ton wallet depuis ton profil.",
        };
      }
      return { ok: false, error: rpc?.error_message || "Confirmation refusée." };
    }

    revalidatePath(`/${loc}/profile/wallet`);
    revalidatePath(`/${loc}/play-now`);
    revalidatePath(`/${loc}/matches/${matchId}`);
    return { ok: true };
  }

  const { data: row, error: rowError } = await supabase
    .from("match_participants")
    .select("status, payment_method")
    .eq("match_id", matchId)
    .eq("player_id", user.id)
    .maybeSingle();

  if (rowError || !row) {
    return { ok: false, error: "Participation introuvable." };
  }

  const phase = resolveViewerParticipationPhase({
    player_id: user.id,
    team: "",
    status: row.status as string,
    payment_method: row.payment_method as string,
  });

  if (phase === "confirmed") {
    return { ok: true };
  }
  if (phase !== "pending") {
    return { ok: false, error: "Cette participation ne peut plus être confirmée." };
  }

  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "confirm_match_participation_on_site",
    {
      p_match_id: matchId,
      p_payment_commitment: true,
    },
  );

  if (rpcError) {
    return { ok: false, error: rpcError.message || "Confirmation refusée." };
  }

  const rpc = (Array.isArray(rpcRows) ? rpcRows[0] : rpcRows) as {
    ok?: boolean;
    error_message?: string;
  } | null;

  if (!rpc?.ok) {
    return { ok: false, error: rpc?.error_message || "Confirmation refusée." };
  }

  revalidatePath(`/${loc}/play-now`);
  revalidatePath(`/${loc}/matches/${matchId}`);
  return { ok: true };
}

/** Décline une participation en attente (libère la place sur le match). */
export async function declineMatchParticipationAction(input: {
  locale: string;
  matchId: string;
}): Promise<DeclineMatchParticipationResult> {
  const loc = input.locale?.trim() || "fr";
  const matchId = input.matchId?.trim();

  if (!matchId) {
    return { ok: false, error: "Données invalides." };
  }

  const supabase = await createSupabaseServerActionClient();
  const auth = await getActionUser(supabase);

  if ("error" in auth) {
    return { ok: false, error: auth.error };
  }

  const user = auth.user;

  const { data: row, error: rowError } = await supabase
    .from("match_participants")
    .select("status, payment_method")
    .eq("match_id", matchId)
    .eq("player_id", user.id)
    .maybeSingle();

  if (rowError || !row) {
    return { ok: false, error: "Participation introuvable." };
  }

  const phase = resolveViewerParticipationPhase({
    player_id: user.id,
    team: "",
    status: row.status as string,
    payment_method: row.payment_method as string,
  });

  if (phase === "confirmed") {
    return { ok: false, error: "Participation déjà confirmée — contacte le club pour annuler." };
  }
  if (phase !== "pending") {
    return { ok: true };
  }

  const { error: deleteError } = await supabase
    .from("match_participants")
    .delete()
    .eq("match_id", matchId)
    .eq("player_id", user.id)
    .eq("status", "pending");

  if (deleteError) {
    return { ok: false, error: deleteError.message || "Impossible de décliner." };
  }

  revalidatePath(`/${loc}/play-now`);
  revalidatePath(`/${loc}/matches/${matchId}`);
  return { ok: true };
}

/** Alias export pour les appels génériques « rejoindre un match ». */
export const joinMatchAction = joinOpenMatchAction;
