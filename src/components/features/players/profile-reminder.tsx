import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getProfileReminder } from "@/modules/players/profile-reminder";
import { ProfileCompletionReminder } from "@/components/features/players/profile-completion-reminder";

export async function ProfileReminder({ locale, labels }: { locale: string; labels: Record<string,string> }) {
  const suggestion = await createSupabaseServerClient().then(getProfileReminder).catch(() => null);
  return suggestion ? <ProfileCompletionReminder locale={locale} labels={labels} {...suggestion} /> : null;
}
