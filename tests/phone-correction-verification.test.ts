import { beforeEach, describe, expect, it, vi } from "vitest";

import { verifyPhoneOtpAction, retryPhoneVerificationRecoveryAction } from "@/modules/phone-verification/actions";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { applyVerifiedPhoneToProfile } from "@/modules/phone-verification/apply-verified-phone";

vi.mock("@/lib/supabase/server-action", () => ({ createSupabaseServerActionClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/lib/phone/verification-channel", () => ({
  getPhoneVerificationChannel: () => "whatsapp", isInstantPhoneVerificationAllowed: () => false,
  isOtpPhoneVerificationChannel: () => true,
}));
vi.mock("@/lib/phone/otp-crypto", () => ({
  generateOtpCode: vi.fn(), hashOtpCode: () => "test-hash", isValidOtpFormat: () => true,
  OTP_EXPIRY_MINUTES: 10, OTP_MAX_ATTEMPTS: 5, OTP_MAX_SENDS_PER_HOUR: 5,
}));
vi.mock("@/modules/phone-verification/apply-verified-phone", () => ({ applyVerifiedPhoneToProfile: vi.fn() }));

function query(data: unknown) {
  return Object.assign(Promise.resolve({ data, error: null }), {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  });
}
const from = vi.fn();
const profile = { phone_verified_at: "2026-01-01", phone_e164: "+21622123456" };
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(createSupabaseServerActionClient).mockResolvedValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "player" } } }) },
  } as unknown as Awaited<ReturnType<typeof createSupabaseServerActionClient>>);
  vi.mocked(createSupabaseAdminClient).mockReturnValue({ from } as unknown as ReturnType<typeof createSupabaseAdminClient>);
  vi.mocked(applyVerifiedPhoneToProfile).mockResolvedValue({ ok: true });
});

describe("correction of an already-confirmed phone", () => {
  it("does not report success for a different number without a challenge", async () => {
    from.mockReturnValueOnce(query(profile)).mockReturnValueOnce(query([])).mockReturnValueOnce(query(null));
    expect(await verifyPhoneOtpAction("55123456", "123456")).toMatchObject({ ok: false, code: "NO_CHALLENGE" });
    expect(applyVerifiedPhoneToProfile).not.toHaveBeenCalled();
  });

  it("applies the new number after the normal confirmation checks", async () => {
    from.mockReturnValueOnce(query(profile))
      .mockReturnValueOnce(query([{ id: "challenge", code_hash: "test-hash", attempts: 0 }]))
      .mockReturnValue(query(null));
    expect(await verifyPhoneOtpAction("55123456", "123456")).toEqual({ ok: true });
    expect(applyVerifiedPhoneToProfile).toHaveBeenCalledWith(expect.anything(), "player", "+21655123456");
  });

  it("does not replace the old number after an incorrect code", async () => {
    from.mockReturnValueOnce(query(profile))
      .mockReturnValueOnce(query([{ id: "challenge", code_hash: "different-test-value", attempts: 0 }]))
      .mockReturnValue(query(null));
    expect(await verifyPhoneOtpAction("55123456", "123456")).toMatchObject({ ok: false, code: "WRONG_CODE" });
    expect(applyVerifiedPhoneToProfile).not.toHaveBeenCalled();
  });

  it("preserves the idempotent success path for the same verified number", async () => {
    from.mockReturnValueOnce(query(profile));
    expect(await verifyPhoneOtpAction("22123456", "123456")).toEqual({ ok: true });
    expect(from).toHaveBeenCalledTimes(1);
    expect(applyVerifiedPhoneToProfile).not.toHaveBeenCalled();
  });

  it("does not let recovery falsely succeed just because the old phone is verified", async () => {
    from.mockReturnValueOnce(query(profile)).mockReturnValueOnce(query(null));
    expect(await retryPhoneVerificationRecoveryAction("55123456")).toMatchObject({ ok: false, code: "NO_CHALLENGE" });
    expect(applyVerifiedPhoneToProfile).not.toHaveBeenCalled();
  });

  it("propagates duplicate-number/save failures instead of claiming a correction", async () => {
    from.mockReturnValueOnce(query(profile))
      .mockReturnValueOnce(query([{ id: "challenge", code_hash: "test-hash", attempts: 0 }]))
      .mockReturnValue(query(null));
    vi.mocked(applyVerifiedPhoneToProfile).mockResolvedValue({ ok: false, error: "Already used", code: "PHONE_IN_USE" });
    expect(await verifyPhoneOtpAction("55123456", "123456")).toMatchObject({ ok: false, code: "PHONE_IN_USE" });
  });
});
