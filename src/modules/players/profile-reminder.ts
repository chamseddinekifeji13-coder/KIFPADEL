import type { SupabaseClient } from "@supabase/supabase-js";
import { missingProfileSuggestions } from "@/domain/rules/profile-reminder";

/** No request-supplied id and no admin client; return only flags, not the birth date. */
export async function getProfileReminder(supabase: SupabaseClient) {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return null;
  const [{data: profile,error: profileError},{data: privateRow,error: privateError}] = await Promise.all([
    supabase.from("profiles").select("city,governorate,suspended_at").eq("id",user.id).maybeSingle(),
    supabase.from("player_private_demographics").select("birth_date").eq("player_id",user.id).maybeSingle(),
  ]);
  if (profileError || privateError || !profile || profile.suspended_at) return null;
  const fields = missingProfileSuggestions(profile, privateRow?.birth_date ?? null);
  return fields.length ? { userId: user.id, fields } : null;
}
