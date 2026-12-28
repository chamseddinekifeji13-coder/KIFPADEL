import { AGE_RANGES, GOVERNORATES, type AgeRange } from "@/domain/rules/player-demographics";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  categoryFromRating,
  categoryRatingBounds,
  playerCategoryLabel,
  type PlayerCategoryId,
} from "@/domain/rules/player-category";
import type { Gender } from "@/domain/types/core";
import { rethrowFrameworkError } from "@/lib/utils/safe-rsc";
import { resolveStoredPlayerAvatarUrl, enrichPlayerDirectoryAvatars } from "@/lib/storage/resolve-player-avatar-url";

export interface Player {
  id: string;
  display_name: string;
  city?: string | null;
  governorate?: string | null;
  age_range?: AgeRange | null;
  email: string;
  avatar_url: string | null;
  /** Affichage ex. P100 */
  league: string;
  leagueCategory: PlayerCategoryId;
  sport_rating: number;
  trust_score: number;
  /** null = profil incomplet pour matchmaking genré */
  gender: Gender | null;
  reliability: string;
  reliability_status?: string;
  federation_license_verified?: boolean;
  created_at: string;
}

export type TopRival = {
  userId: string;
  name: string;
  wins: number;
  losses: number;
  encounters: number;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  city?: string | null;
  governorate?: string | null;
  age_range?: string | null;
  email?: string | null;
  avatar_url: string | null;
  league: string | null;
  sport_rating: number | null;
  trust_score: number | null;
  gender: string | null;
  reliability: string | null;
  reliability_status: string | null;
  federation_license_verified?: boolean | null;
  federation_license_status?: string | null;
  created_at?: string;
};

function resolvePlayerCategory(_row: ProfileRow, sportRating: number): PlayerCategoryId {
  return categoryFromRating(sportRating);
}

function normalizePlayer(row: ProfileRow): Player {
  const sportRating = Number(row.sport_rating ?? 1200);
  const trustScore = Number(row.trust_score ?? 70);
  const g = row.gender;
  const gender = g === "male" || g === "female" ? g : null;

  return {
    id: row.id,
    display_name: row.display_name ?? "Player",
    city: row.city ?? null,
    governorate: row.governorate ?? null,
    age_range: AGE_RANGES.includes(row.age_range as AgeRange) ? row.age_range as AgeRange : null,
    email: row.email ?? "",
    avatar_url: row.avatar_url ?? null,
    leagueCategory: resolvePlayerCategory(row, sportRating),
    league: playerCategoryLabel(resolvePlayerCategory(row, sportRating)),
    sport_rating: sportRating,
    trust_score: trustScore,
    gender,
    reliability: row.reliability ?? row.reliability_status ?? "healthy",
    reliability_status: row.reliability_status ?? row.reliability ?? "healthy",
    federation_license_verified:
      Boolean(row.federation_license_verified) || row.federation_license_status === "verified",
    created_at: row.created_at ?? new Date().toISOString(),
  };
}

export type FetchPlayersOptions = {
  excludeUserId?: string;
  category?: PlayerCategoryId;
  licensedOnly?: boolean;
  city?: string;
  governorate?: string;
  ageRange?: AgeRange;
};

/**
 * Repository for Player/Profile related database operations.
 */
export async function fetchPlayers(
  query?: string,
  options?: FetchPlayersOptions,
): Promise<Player[]> {
  try {
    const supabase = await createSupabaseServerClient();

    let request = supabase
      .from("player_directory")
      .select(
        "id, display_name, avatar_url, league, sport_rating, trust_score, gender, reliability_status, created_at, federation_license_verified, city, governorate, age_range",
      )
      .order("sport_rating", { ascending: false });

    if (options?.excludeUserId) {
      request = request.neq("id", options.excludeUserId);
    }

    if (options?.category) {
      const { min, max } = categoryRatingBounds(options.category);
      request = request.gte("sport_rating", min);
      if (max !== null) {
        request = request.lte("sport_rating", max);
      }
    }

    if (options?.licensedOnly) {
      request = request.eq("federation_license_verified", true);
    }

    if (options?.city?.trim()) {
      const literal = options.city.trim().slice(0, 80).replace(/[\\%_]/g, "\\$&");
      request = request.ilike("city", `%${literal}%`);
    }
    if (options?.governorate && GOVERNORATES.includes(options.governorate as typeof GOVERNORATES[number])) {
      request = request.eq("governorate", options.governorate);
    }
    if (options?.ageRange && AGE_RANGES.includes(options.ageRange)) {
      request = request.eq("age_range", options.ageRange);
    }

    if (query) {
      request = request.ilike("display_name", `%${query}%`);
    }

    const { data, error } = await request;

    if (error) {
      console.warn("[players.fetchPlayers] supabase error", error.message);
      return [];
    }

    const players = ((data ?? []) as ProfileRow[]).map(normalizePlayer);
    return enrichPlayerDirectoryAvatars(players);
  } catch (err) {
    rethrowFrameworkError(err);
    console.warn("[players.fetchPlayers] unexpected error", err);
    return [];
  }
}

/** Profil léger pour rejoindre un match (évite avatar/storage). */
export async function fetchViewerJoinProfile(userId: string): Promise<{
  gender: Gender | null;
  displayName: string;
}> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("gender, display_name")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data) {
      return { gender: null, displayName: "Joueur" };
    }

    const g = data.gender;
    return {
      gender: g === "male" || g === "female" ? g : null,
      displayName: data.display_name?.trim() || "Joueur",
    };
  } catch (err) {
    rethrowFrameworkError(err);
    return { gender: null, displayName: "Joueur" };
  }
}

export async function fetchPlayerById(userId: string): Promise<Player | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      console.warn("[players.fetchPlayerById] supabase error", error.message);
      return null;
    }

    const row = data as ProfileRow;
    const metadataAvatar =
      user?.id === userId && typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url
        : null;

    let avatarUrl = row.avatar_url ?? metadataAvatar;
    if (!avatarUrl) {
      avatarUrl = await resolveStoredPlayerAvatarUrl(userId);
    }

    return normalizePlayer({
      ...row,
      avatar_url: avatarUrl,
    });
  } catch (err) {
    rethrowFrameworkError(err);
    console.warn("[players.fetchPlayerById] unexpected error", err);
    return null;
  }
}

export async function fetchTopRivals(userId: string, limit = 3): Promise<TopRival[]> {
  try {
    const supabase = await createSupabaseServerClient();

    const { data: myParticipations, error: myMatchesError } = await supabase
      .from("match_participants")
      .select("match_id")
      .eq("player_id", userId);

    if (myMatchesError || !myParticipations || myParticipations.length === 0) {
      return [];
    }

    const myMatchIds = [...new Set(myParticipations.map((entry) => entry.match_id))];

    const { data: allParticipants, error: participantsError } = await supabase
      .from("match_participants")
      .select("match_id, player_id")
      .in("match_id", myMatchIds);

    if (participantsError || !allParticipants) {
      return [];
    }

    const rivalCounts = new Map<string, number>();
    allParticipants.forEach((row) => {
      if (row.player_id !== userId) {
        rivalCounts.set(row.player_id, (rivalCounts.get(row.player_id) ?? 0) + 1);
      }
    });

    const rivalIds = [...rivalCounts.keys()];
    if (rivalIds.length === 0) {
      return [];
    }

    const { data: rivalProfiles } = await supabase
      .from("profiles")
      .select("id, display_name")
      .in("id", rivalIds);

    const nameById = new Map<string, string>();
    (rivalProfiles ?? []).forEach((profile) => {
      nameById.set(profile.id, profile.display_name ?? "Player");
    });

    const rivals = rivalIds
      .map((id) => {
        const encounters = rivalCounts.get(id) ?? 0;
        return {
          userId: id,
          name: nameById.get(id) ?? "Player",
          wins: 0,
          losses: 0,
          encounters,
        };
      })
      .sort((a, b) => b.encounters - a.encounters)
      .slice(0, limit);

    return rivals;
  } catch (err) {
    rethrowFrameworkError(err);
    return [];
  }
}

export async function addTrustEvent(payload: {
  player_id: string;
  kind: string;
  delta: number;
  booking_id?: string | null;
}) {
  const supabase = await createSupabaseServerClient();

  const { data: eventId, error: rpcError } = await supabase.rpc("apply_trust_adjustment", {
    p_player_id: payload.player_id,
    p_kind: payload.kind,
    p_delta: payload.delta,
    p_booking_id: payload.booking_id ?? null,
  });

  if (rpcError) {
    throw new Error(rpcError.message);
  }

  if (!eventId) {
    throw new Error("apply_trust_adjustment returned no row id");
  }

  return { id: String(eventId), player_id: payload.player_id } as const;
}

export async function updatePlayerLeague(playerId: string, league: string) {
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from("profiles").update({ league }).eq("id", playerId);

  if (error) throw new Error(error.message);
}
