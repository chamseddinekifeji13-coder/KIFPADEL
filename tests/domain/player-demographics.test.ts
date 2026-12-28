import { describe, expect, it } from "vitest";
import { AGE_RANGES, GOVERNORATES, ageOnDate, parseDemographics, publicAgeRange, todayInTunisia } from "@/domain/rules/player-demographics";

function form(values: Record<string, string>) {
  const input = new FormData();
  for (const [key, value] of Object.entries(values)) input.set(key, value);
  return input;
}

describe("player demographics", () => {
  it("uses the Tunisian calendar date at midnight", () => {
    expect(todayInTunisia(new Date("2026-12-27T23:30:00Z"))).toBe("2026-12-28");
  });
  it.each([
    ["2000-12-28", "2026-12-27", 25], ["2000-12-28", "2026-12-28", 26],
    ["2004-02-29", "2026-02-28", 21], ["2004-02-29", "2026-03-01", 22],
    ["2026-12-28", "2026-12-28", 0], ["1906-01-01", "2026-12-28", 120],
    ["1905-01-01", "2026-12-28", null], ["2027-01-01", "2026-12-28", null],
    ["2001-02-29", "2026-12-28", null], ["2000-13-01", "2026-12-28", null],
    ["invalid", "2026-12-28", null], [null, "2026-12-28", null],
  ])("calculates %s at %s as %s", (birth, today, age) => {
    expect(ageOnDate(birth, today)).toBe(age);
  });
  it.each([
    [17, null], [18, "18-24"], [24, "18-24"], [25, "25-34"], [34, "25-34"],
    [35, "35-44"], [44, "35-44"], [45, "45-54"], [54, "45-54"], [55, "55-64"],
    [64, "55-64"], [65, "65+"], [120, "65+"],
  ])("only publishes adult age ranges: %i -> %s", (age, range) => {
    expect(publicAgeRange(`${2026 - age}-01-01`, true, "2026-12-28")).toBe(range);
  });
  it("never exposes a range without opt-in or a date", () => {
    expect(publicAgeRange("1990-01-01", false, "2026-12-28")).toBeNull();
    expect(publicAgeRange(null, true, "2026-12-28")).toBeNull();
  });
  it("accepts optional empty data and explicit removal", () => {
    expect(parseDemographics(form({}), "2026-12-28")).toEqual({ city: null, governorate: null, birthDate: null, shareAgeRange: false });
  });
  it("normalizes whitespace without inventing a governorate", () => {
    expect(parseDemographics(form({ city: "  La Marsa  ", birthDate: "1990-01-01" }), "2026-12-28"))
      .toEqual({ city: "La Marsa", governorate: null, birthDate: "1990-01-01", shareAgeRange: false });
  });
  it.each<Record<string, string>>([
    { city: "a".repeat(81) }, { city: "Tunis\nAriana" }, { governorate: "unknown" },
    { birthDate: "2000-02-30" }, { birthDate: "2027-01-01" }, { shareAgeRange: "1" },
    { birthDate: "2010-01-01", shareAgeRange: "1" },
  ])("rejects invalid input %j", (values) => {
    expect(parseDemographics(form(values), "2026-12-28")).toBeNull();
  });
  it("accepts all 24 governorates and all public range identifiers", () => {
    expect(GOVERNORATES).toHaveLength(24);
    expect(new Set(GOVERNORATES).size).toBe(24);
    for (const governorate of GOVERNORATES) expect(parseDemographics(form({ governorate }))).not.toBeNull();
    expect(AGE_RANGES).toEqual(["18-24", "25-34", "35-44", "45-54", "55-64", "65+"]);
  });
});
