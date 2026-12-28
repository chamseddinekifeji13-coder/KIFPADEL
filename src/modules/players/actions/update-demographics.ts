"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseDemographics } from "@/domain/rules/player-demographics";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";

export async function updateDemographicsAction(form: FormData) {
  const locale = form.get("locale") === "en" ? "en" : "fr";
  const supabase = await createSupabaseServerActionClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/${locale}/auth/sign-in?next=/${locale}/profile/edit`);
  const input = parseDemographics(form);
  if (!input) redirect(`/${locale}/profile/edit?demographics=invalid`);
  const { error } = await supabase.rpc("update_my_player_demographics", {
    p_city: input.city, p_governorate: input.governorate,
    p_birth_date: input.birthDate, p_share_age_range: input.shareAgeRange,
  });
  if (error) {
    // Do not log submitted dates or server error details containing personal data.
    console.warn("[updateDemographicsAction] could not save demographics");
    redirect(`/${locale}/profile/edit?demographics=failed`);
  }
  for (const language of ["fr", "en"]) {
    revalidatePath(`/${language}/profile`);
    revalidatePath(`/${language}/profile/edit`);
    revalidatePath(`/${language}/find-players`);
    revalidatePath(`/${language}/admin/players`);
  }
  redirect(`/${locale}/profile/edit?demographics=updated`);
}
