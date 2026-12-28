export const GOVERNORATES = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa", "Jendouba", "Kairouan",
  "Kasserine", "Kébili", "Le Kef", "Mahdia", "La Manouba", "Médenine", "Monastir",
  "Nabeul", "Sfax", "Sidi Bouzid", "Siliana", "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
] as const;
export const AGE_RANGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"] as const;
export type AgeRange = (typeof AGE_RANGES)[number];

/** Calendar date in Tunisia: not a stored age that becomes stale after birthdays. */
export function todayInTunisia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function ageOnDate(birthDate: string | null, today = todayInTunisia()): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthDate || birthDate > today) return null;
  const age = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
  return age >= 0 && age <= 120 ? age : null;
}

export function publicAgeRange(birthDate: string | null, share: boolean, today?: string): AgeRange | null {
  const age = ageOnDate(birthDate, today);
  if (!share || age === null || age < 18) return null;
  if (age < 25) return "18-24";
  if (age < 35) return "25-34";
  if (age < 45) return "35-44";
  if (age < 55) return "45-54";
  if (age < 65) return "55-64";
  return "65+";
}

export function parseDemographics(form: FormData, today = todayInTunisia()) {
  const city = String(form.get("city") ?? "").trim();
  const governorate = String(form.get("governorate") ?? "").trim();
  const birthDate = String(form.get("birthDate") ?? "").trim() || null;
  const shareAgeRange = form.get("shareAgeRange") === "1";
  if (city.length > 80 || /[\u0000-\u001f\u007f]/.test(city) ||
      (governorate && !GOVERNORATES.includes(governorate as typeof GOVERNORATES[number])) ||
      (birthDate !== null && ageOnDate(birthDate, today) === null) ||
      (shareAgeRange && publicAgeRange(birthDate, true, today) === null)) return null;
  return { city: city || null, governorate: governorate || null, birthDate, shareAgeRange };
}
