"use server";

import { publicEnv } from "@/lib/config/env";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { getDictionary } from "@/i18n/get-dictionary";
import { getSuperAdminActor } from "@/modules/admin/actor";
import { insertAuditRow } from "@/modules/admin/audit-log";
import { parsePhoneCorrectionInput, type PhoneCorrectionState } from "@/modules/admin/phone-correction";
import { isResendConfigured, sendTransactionalEmail } from "@/modules/notifications/email-resend";
import { buildGreeting, buildKifpadelEmailHtml, escapeHtml } from "@/modules/notifications/kifpadel-email-template";

export async function adminRequestPhoneCorrectionAction(
  _previous: PhoneCorrectionState,
  formData: FormData,
): Promise<PhoneCorrectionState> {
  const input = parsePhoneCorrectionInput(formData);
  if (!input) return { status: "error", code: "invalid" };

  try {
    const supabase = await createSupabaseServerActionClient();
    const actor = await getSuperAdminActor(supabase);
    if (!actor) return { status: "error", code: "unauthorized" };
    // Do not let the development email simulator report a real notification.
    if (!isResendConfigured()) return { status: "error", code: "notConfigured" };

    // The recipient comes only from the server-side profile, never the browser.
    const { data: player, error: playerError } = await supabase
      .from("profiles")
      .select("email, display_name")
      .eq("id", input.playerId)
      .maybeSingle();
    if (playerError || !player) return { status: "error", code: "unavailable" };
    const email = player.email?.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { status: "error", code: "noEmail" };
    }

    // Shared, best-effort cooldown across admins (also covers unsuccessful attempts).
    const { data: recent, error: recentError } = await supabase
      .from("audit_log")
      .select("id")
      .eq("action", "PHONE_CORRECTION_REQUEST")
      .eq("target_table", "profiles")
      .eq("target_id", input.playerId)
      .gte("created_at", new Date(Date.now() - 5 * 60 * 1000).toISOString())
      .limit(1)
      .maybeSingle();
    if (recentError) return { status: "error", code: "unavailable" };
    if (recent) return { status: "error", code: "recent" };

    const labels = (await getDictionary(input.locale)).admin;
    const href = new URL(`/${input.locale}/profile/verify-phone?edit=1`, publicEnv.siteUrl).toString();
    const content = {
      subject: labels.phoneCorrectionEmailSubject,
      html: buildKifpadelEmailHtml({
        locale: input.locale,
        title: labels.phoneCorrectionEmailSubject,
        greetingLine: buildGreeting(input.locale, player.display_name),
        bodyHtml: `<p>${escapeHtml(input.message).replace(/\r?\n/g, "<br />")}</p><p>${escapeHtml(labels.phoneCorrectionEmailHint)}</p>`,
        cta: { label: labels.phoneCorrectionEmailCta, href },
      }),
      text: `${input.message}\n\n${labels.phoneCorrectionEmailHint}\n\n${labels.phoneCorrectionEmailCta} : ${href}`,
    };
    const audit = {
      actor_profile_id: actor.userId,
      actor_global_role: actor.globalRole,
      target_table: "profiles",
      target_id: input.playerId,
      metadata: { kind: input.kind, channel: "email" },
    };
    // Keep an audit trail even if the provider times out. No message/contact PII in it.
    const recorded = await insertAuditRow(supabase, { ...audit, action: "PHONE_CORRECTION_REQUEST" });
    if (!recorded.ok) return { status: "error", code: "unavailable" };

    const sent = await sendTransactionalEmail({ to: email, ...content });
    const logged = await insertAuditRow(supabase, {
      ...audit,
      action: sent.ok ? "PHONE_CORRECTION_EMAIL_ACCEPTED" : "PHONE_CORRECTION_EMAIL_FAILED",
    }).catch(() => ({ ok: false as const, error: "Audit unavailable" }));
    if (!sent.ok) return { status: "error", code: "sendFailed" };
    // Provider acceptance is not proof of delivery to the player's inbox.
    return { status: "sent", code: logged.ok ? "accepted" : "auditWarning" };
  } catch {
    console.error("[adminRequestPhoneCorrectionAction] request failed");
    return { status: "error", code: "unavailable" };
  }
}
