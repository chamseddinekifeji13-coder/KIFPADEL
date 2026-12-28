export type ProfileReminderField = "locality" | "birthDate";
export const PROFILE_REMINDER_DELAY_MS = 7 * 24 * 60 * 60 * 1000;

/** DOB is a suggestion, never an eligibility gate or a request for public sharing. */
export function missingProfileSuggestions(profile: { city: string | null; governorate: string | null }, birthDate: string | null): ProfileReminderField[] {
  const fields: ProfileReminderField[] = [];
  if (!profile.city?.trim() || !profile.governorate?.trim()) fields.push("locality");
  if (!birthDate) fields.push("birthDate");
  return fields;
}
export function isReminderSnoozed(raw: string | null, now: number): boolean {
  if (!raw) return false;
  const until = Number(raw);
  return Number.isFinite(until) && until > now && until <= now + PROFILE_REMINDER_DELAY_MS;
}
export function reminderStorageKey(userId: string): string {
  return `kifpadel:profile-suggestions:v1:${userId}`;
}
