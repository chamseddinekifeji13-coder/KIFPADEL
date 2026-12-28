import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Call only with the current user id; RLS also limits this read to self/super_admin. */
export async function fetchOwnDemographics(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("player_private_demographics")
    .select("birth_date, share_age_range").eq("player_id", userId).maybeSingle();
  return {
    available: !error,
    birthDate: (data?.birth_date as string | null) ?? null,
    shareAgeRange: data?.share_age_range === true,
  };
}
