"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { submitFederationLicense } from "@/modules/federation-license/service";

export async function submitFederationLicenseAction(formData: FormData): Promise<void> {
  const locale = String(formData.get("locale") ?? "fr").trim() || "fr";
  const licenseNumber = String(formData.get("licenseNumber") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const returnTo = String(formData.get("returnTo") ?? `/${locale}/profile`).trim();

  const supabase = await createSupabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth/sign-in`);
  }

  const result = await submitFederationLicense(user.id, licenseNumber, category);
  if (!result.ok) {
    const params = new URLSearchParams({ licenseError: result.code ?? "error" });
    redirect(`${returnTo}?${params.toString()}`);
  }

  revalidatePath(`/${locale}/profile`);
  revalidatePath(`/${locale}/admin/players`);
  redirect(`${returnTo}?licenseSubmitted=1`);
}
