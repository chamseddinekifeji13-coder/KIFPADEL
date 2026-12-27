import { beforeEach, describe, expect, it, vi } from "vitest";

import { adminRequestPhoneCorrectionAction } from "@/modules/admin/actions/phone-correction";
import { parsePhoneCorrectionInput } from "@/modules/admin/phone-correction";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { getSuperAdminActor } from "@/modules/admin/actor";
import { insertAuditRow } from "@/modules/admin/audit-log";
import { isResendConfigured, sendTransactionalEmail } from "@/modules/notifications/email-resend";

vi.mock("@/lib/supabase/server-action", () => ({ createSupabaseServerActionClient: vi.fn() }));
vi.mock("@/modules/admin/actor", () => ({ getSuperAdminActor: vi.fn() }));
vi.mock("@/modules/admin/audit-log", () => ({ insertAuditRow: vi.fn() }));
vi.mock("@/modules/notifications/email-resend", () => ({ isResendConfigured: vi.fn(), sendTransactionalEmail: vi.fn() }));
vi.mock("@/lib/config/env", () => ({ publicEnv: { siteUrl: "https://preview.example.test" } }));

const playerId = "00000000-0000-4000-8000-000000000001";
function form(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ locale: "fr", player_id: playerId, kind: "missing", message: "Merci d’ajouter votre téléphone.", ...values })) data.set(key, value);
  return data;
}
function query(data: unknown, error: unknown = null) {
  const chain = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error }),
  };
  return chain;
}
let profile: ReturnType<typeof query>;
let recent: ReturnType<typeof query>;
const from = vi.fn();
const run = (data = form()) => adminRequestPhoneCorrectionAction({ status: "idle" }, data);

beforeEach(() => {
  vi.resetAllMocks();
  profile = query({ email: "player@example.test", display_name: "Alice <Admin>" });
  recent = query(null);
  from.mockImplementation((table: string) => table === "profiles" ? profile : recent);
  vi.mocked(createSupabaseServerActionClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createSupabaseServerActionClient>>);
  vi.mocked(getSuperAdminActor).mockResolvedValue({ userId: "admin", globalRole: "super_admin" });
  vi.mocked(isResendConfigured).mockReturnValue(true);
  vi.mocked(insertAuditRow).mockResolvedValue({ ok: true });
  vi.mocked(sendTransactionalEmail).mockResolvedValue({ ok: true });
});

describe("phone correction request", () => {
  it.each<Record<string, string>>([{ player_id: "invalid" }, { locale: "xx" }, { kind: "other" }, { message: " " }, { message: "x".repeat(1001) }])("rejects malformed input %j", async (values) => {
    expect(parsePhoneCorrectionInput(form(values))).toBeNull();
    expect(await run(form(values))).toEqual({ status: "error", code: "invalid" });
    expect(createSupabaseServerActionClient).not.toHaveBeenCalled();
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated/non-super-admin actors server-side", async () => {
    vi.mocked(getSuperAdminActor).mockResolvedValue(null);
    expect(await run()).toEqual({ status: "error", code: "unauthorized" });
    expect(from).not.toHaveBeenCalled();
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("does not use the development email simulator", async () => {
    vi.mocked(isResendConfigured).mockReturnValue(false);
    expect(await run()).toEqual({ status: "error", code: "notConfigured" });
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it.each([null, { email: null }, { email: "not an email" }])("refuses missing player/contact %j", async (player) => {
    profile.maybeSingle.mockResolvedValue({ data: player, error: null });
    expect((await run()).status).toBe("error");
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("stops after a failed profile read", async () => {
    profile.maybeSingle.mockResolvedValue({ data: null, error: { message: "offline" } });
    expect(await run()).toEqual({ status: "error", code: "unavailable" });
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("suppresses recent attempts, including requests made by other admins", async () => {
    recent.maybeSingle.mockResolvedValue({ data: { id: "previous" }, error: null });
    expect(await run()).toEqual({ status: "error", code: "recent" });
    expect(recent.eq).toHaveBeenCalledWith("target_id", playerId);
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it("fails closed if the cooldown cannot be read or the audit cannot be recorded", async () => {
    recent.maybeSingle.mockResolvedValue({ data: null, error: { message: "offline" } });
    expect((await run()).code).toBe("unavailable");
    recent.maybeSingle.mockResolvedValue({ data: null, error: null });
    vi.mocked(insertAuditRow).mockResolvedValue({ ok: false, error: "unavailable" });
    expect((await run()).code).toBe("unavailable");
    expect(sendTransactionalEmail).not.toHaveBeenCalled();
  });

  it.each(["missing", "incorrect"])("sends the %s template/custom message only to the server-side recipient", async (kind) => {
    const message = '<script>alert("test")</script>\nMerci & à bientôt';
    expect(await run(form({ kind, message, email: "other@example.test", href: "https://other.example.test" }))).toEqual({ status: "sent", code: "accepted" });
    const email = vi.mocked(sendTransactionalEmail).mock.calls[0][0];
    expect(email.to).toBe("player@example.test");
    expect(profile.eq).toHaveBeenCalledWith("id", playerId);
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("<br />");
    expect(email.html).toContain("https://preview.example.test/fr/profile/verify-phone?edit=1");
    expect(email.text).toContain(message);
    expect(email.text).not.toContain(playerId);
    expect(insertAuditRow).toHaveBeenNthCalledWith(1, expect.anything(), expect.objectContaining({ action: "PHONE_CORRECTION_REQUEST", target_id: playerId, metadata: { kind, channel: "email" } }));
    expect(insertAuditRow).toHaveBeenNthCalledWith(2, expect.anything(), expect.objectContaining({ action: "PHONE_CORRECTION_EMAIL_ACCEPTED" }));
  });

  it("uses English email content and preserves the signed-in correction route", async () => {
    await run(form({ locale: "en" }));
    const email = vi.mocked(sendTransactionalEmail).mock.calls[0][0];
    expect(email.subject).toContain("Update your phone");
    expect(email.html).toContain("/en/profile/verify-phone?edit=1");
  });

  it("does not claim success on a provider failure", async () => {
    vi.mocked(sendTransactionalEmail).mockResolvedValue({ ok: false, error: "failure" });
    expect(await run()).toEqual({ status: "error", code: "sendFailed" });
    expect(insertAuditRow).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ action: "PHONE_CORRECTION_EMAIL_FAILED" }));
  });

  it("reports accepted email separately from a failed outcome audit", async () => {
    vi.mocked(insertAuditRow).mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: "offline" });
    expect(await run()).toEqual({ status: "sent", code: "auditWarning" });
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);
  });
});
