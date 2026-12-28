import { beforeEach, describe, expect, it, vi } from "vitest";
import { updateDemographicsAction } from "@/modules/players/actions/update-demographics";
import { fetchAdminPlayersList } from "@/modules/admin/repository";
import { fetchPlayers } from "@/modules/players/repository";
import { createSupabaseServerActionClient } from "@/lib/supabase/server-action";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`REDIRECT:${url}`); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server-action", () => ({ createSupabaseServerActionClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/lib/storage/resolve-player-avatar-url", () => ({ enrichPlayerDirectoryAvatars: (players: unknown) => players, resolveStoredPlayerAvatarUrl: vi.fn() }));
const rpc = vi.fn();
const getUser = vi.fn();
function form(values: Record<string, string> = {}) {
  const input = new FormData();
  for (const [key, value] of Object.entries({ locale: "fr", city: "La Marsa", governorate: "Tunis", birthDate: "1990-01-01", shareAgeRange: "1", ...values })) input.set(key, value);
  return input;
}
beforeEach(() => {
  vi.clearAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "self" } } });
  rpc.mockResolvedValue({ error: null });
  vi.mocked(createSupabaseServerActionClient).mockResolvedValue({ auth: { getUser }, rpc } as unknown as Awaited<ReturnType<typeof createSupabaseServerActionClient>>);
});
describe("demographics save action", () => {
  it("requires a signed-in player", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(updateDemographicsAction(form())).rejects.toThrow("/fr/auth/sign-in");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("never accepts another profile id from the browser", async () => {
    await expect(updateDemographicsAction(form({ player_id: "other", userId: "other" }))).rejects.toThrow("demographics=updated");
    expect(rpc).toHaveBeenCalledExactlyOnceWith("update_my_player_demographics", {
      p_city: "La Marsa", p_governorate: "Tunis", p_birth_date: "1990-01-01", p_share_age_range: true,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/en/find-players");
    expect(revalidatePath).toHaveBeenCalledWith("/fr/admin/players");
  });
  it("rejects invalid inputs without a partial write", async () => {
    await expect(updateDemographicsAction(form({ birthDate: "2000-02-30" }))).rejects.toThrow("demographics=invalid");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("supports removing an optional birth date and consent", async () => {
    await expect(updateDemographicsAction(form({ birthDate: "", shareAgeRange: "" }))).rejects.toThrow("demographics=updated");
    expect(rpc).toHaveBeenCalledWith("update_my_player_demographics", expect.objectContaining({ p_birth_date: null, p_share_age_range: false }));
  });
  it("does not report success on a database/migration failure", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    rpc.mockResolvedValue({ error: { message: "contains birth date" } });
    await expect(updateDemographicsAction(form({ locale: "en" }))).rejects.toThrow("/en/profile/edit?demographics=failed");
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(warning).not.toHaveBeenCalledWith(expect.stringContaining("birth date"));
    warning.mockRestore();
  });
});

describe("directory locality and age filters", () => {
  function directory() {
    const query = Object.assign(Promise.resolve({ data: [{ id: "other", display_name: "Alice", city: "La Marsa", governorate: "Tunis", age_range: "25-34", sport_rating: 1200 }], error: null }), {
      select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), neq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), ilike: vi.fn().mockReturnThis(),
    });
    const from = vi.fn().mockReturnValue(query);
    vi.mocked(createSupabaseServerClient).mockResolvedValue({ from } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
    return { query, from };
  }
  it("combines locality, shared age range, category and license filters", async () => {
    const { query, from } = directory();
    const players = await fetchPlayers("Alice", { city: " Marsa ", governorate: "Tunis", ageRange: "25-34", category: "p100", licensedOnly: true, excludeUserId: "self" });
    expect(from).toHaveBeenCalledWith("player_directory");
    expect(query.eq).toHaveBeenCalledWith("age_range", "25-34");
    expect(query.eq).toHaveBeenCalledWith("governorate", "Tunis");
    expect(query.eq).toHaveBeenCalledWith("federation_license_verified", true);
    expect(query.ilike).toHaveBeenCalledWith("city", "%Marsa%");
    expect(query.neq).toHaveBeenCalledWith("id", "self");
    expect(players[0]).toMatchObject({ city: "La Marsa", governorate: "Tunis", age_range: "25-34" });
    expect(players[0]).not.toHaveProperty("birth_date");
    expect(players[0]).not.toHaveProperty("age");
    expect(query.select.mock.calls[0][0]).not.toMatch(/birth_date/);
  });
  it("escapes city wildcards so they do not broaden the search", async () => {
    const { query } = directory();
    await fetchPlayers(undefined, { city: "100%_\\" });
    expect(query.ilike).toHaveBeenCalledWith("city", "%100\\%\\_\\\\%");
  });
  it("does not filter out unknown/hidden ages when no age filter is selected", async () => {
    const { query } = directory();
    await fetchPlayers();
    expect(query.eq).not.toHaveBeenCalled();
  });
});

describe("admin exact age projection", () => {
  it("returns calculated age, never the private birth date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-28T11:00:00Z"));
    try {
      const profiles = Object.assign(Promise.resolve({ data: [{ id: "player", display_name: "Alice", city: "Ariana", governorate: "Ariana", main_club_id: null }], error: null }), {
        select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
      });
      const privateData = {
        select: vi.fn().mockReturnThis(), in: vi.fn().mockResolvedValue({ data: [{ player_id: "player", birth_date: "1990-12-29" }], error: null }),
      };
      vi.mocked(createSupabaseServerClient).mockResolvedValue({ from: (table: string) => table === "profiles" ? profiles : privateData } as unknown as Awaited<ReturnType<typeof createSupabaseServerClient>>);
      const result = await fetchAdminPlayersList({});
      expect(result[0]).toMatchObject({ id: "player", age: 35, city: "Ariana" });
      expect(result[0]).not.toHaveProperty("birth_date");
      expect(JSON.stringify(result)).not.toContain("1990-12-29");
    } finally {
      vi.useRealTimers();
    }
  });
});
