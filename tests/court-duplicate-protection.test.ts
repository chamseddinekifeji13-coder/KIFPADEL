import { beforeEach, describe, expect, it, vi } from "vitest";
import { createCourtAction } from "@/modules/clubs/actions/create-court";
import { updateCourtLabelAction } from "@/modules/clubs/actions/update-court-label";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { assertClubStaffCanManage } from "@/modules/clubs/actions/club-staff-guard";
import { revalidatePath } from "next/cache";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server-action", () => ({ createSupabaseServerActionClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/modules/clubs/actions/club-staff-guard", () => ({
  assertClubStaffCanManage: vi.fn(), clubStaffForbiddenMessage: () => "forbidden",
}));
const getUser = vi.fn();
const rpc = vi.fn();
const from = vi.fn();
function form(values: Record<string, string> = {}) {
  const data = new FormData();
  for (const [k, v] of Object.entries({ club_id: "club", court_id: "court", label: "Terrain 1", locale: "fr", ...values })) data.set(k, v);
  return data;
}
beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "staff" } } });
  vi.mocked(createSupabaseServerActionClient).mockResolvedValue({ auth: { getUser } } as unknown as Awaited<ReturnType<typeof createSupabaseServerActionClient>>);
  vi.mocked(assertClubStaffCanManage).mockResolvedValue({ ok: true });
  vi.mocked(createSupabaseAdminClient).mockReturnValue({ rpc, from } as unknown as ReturnType<typeof createSupabaseAdminClient>);
  rpc.mockResolvedValue({ data: "new-court", error: null });
});

describe("automatic court creation", () => {
  it("uses the atomic allocator, not count+1 or a browser-supplied label", async () => {
    expect(await createCourtAction(form({ label: "Other", nextIndex: "999" }))).toEqual({ ok: true });
    expect(assertClubStaffCanManage).toHaveBeenCalledWith(expect.anything(), "club", "staff");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("create_numbered_club_court", { p_club_id: "club" });
    expect(from).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/fr/club/courts", "page");
  });
  it("refuses an empty target before accessing admin credentials", async () => {
    expect((await createCourtAction(form({ club_id: "" }))).ok).toBe(false);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
  });
  it("requires authentication", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await createCourtAction(form())).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("requires permission on the specific club", async () => {
    vi.mocked(assertClubStaffCanManage).mockResolvedValue({ ok: false, error: "forbidden" });
    expect(await createCourtAction(form())).toEqual({ ok: false, error: "forbidden" });
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
  });
  it.each(["42883", "40001", "23505"])("does not silently fall back if the allocator fails: %s", async (code) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValue({ data: null, error: { code } });
    expect((await createCourtAction(form())).ok).toBe(false);
    expect(from).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe("court renaming", () => {
  function setup(error: { code: string } | null = null, club = "club") {
    const select = {
      select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: "court", club_id: club }, error: null }),
    };
    const update = Object.assign(Promise.resolve({ error }), { update: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() });
    from.mockReturnValueOnce(select).mockReturnValueOnce(update);
    return update;
  }
  it.each(["fr", "en"])("explains duplicate-name conflicts in %s", async (locale) => {
    setup({ code: "23505" });
    const result = await updateCourtLabelAction(form({ locale }));
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.error).toContain(locale === "fr" ? "porte déjà ce nom" : "already exists");
    expect(revalidatePath).not.toHaveBeenCalled();
  });
  it("allows the database to arbitrate names atomically without a racy pre-check", async () => {
    const update = setup();
    expect(await updateCourtLabelAction(form({ label: " Court Central " }))).toEqual({ ok: true });
    expect(update.update).toHaveBeenCalledWith({ label: "Court Central" });
    expect(update.eq).toHaveBeenCalledWith("club_id", "club");
  });
  it("refuses another club's court", async () => {
    const update = setup(null, "other");
    expect((await updateCourtLabelAction(form())).ok).toBe(false);
    expect(update.update).not.toHaveBeenCalled();
  });
  it.each(["", "a".repeat(121)])("preserves input validation", async (label) => {
    expect((await updateCourtLabelAction(form({ label }))).ok).toBe(false);
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
  });
});
