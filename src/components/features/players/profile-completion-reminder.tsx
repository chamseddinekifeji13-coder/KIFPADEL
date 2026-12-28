"use client";

import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { isReminderSnoozed, PROFILE_REMINDER_DELAY_MS, reminderStorageKey, type ProfileReminderField } from "@/domain/rules/profile-reminder";
import { isSensitiveUpdatePath } from "@/lib/pwa/update-policy";

const LOCAL_EVENT = "kifpadel:profile-reminder-dismissed";
function subscribe(callback: () => void) {
  window.addEventListener("storage",callback); window.addEventListener(LOCAL_EVENT,callback);
  return () => {window.removeEventListener("storage",callback);window.removeEventListener(LOCAL_EVENT,callback);};
}
const serverSnapshot = () => true; // no reminder flash before reading device preference
const dismissedInTab = new Map<string,number>();
export function ProfileCompletionReminder({ locale, userId, fields, labels: l }: {
  locale: string; userId: string; fields: ProfileReminderField[]; labels: Record<string,string>;
}) {
  const pathname = usePathname() ?? "";
  const key = reminderStorageKey(userId);
  const snapshot = useCallback(() => {
    if ((dismissedInTab.get(key) ?? 0) > Date.now()) return true;
    try { return isReminderSnoozed(localStorage.getItem(key),Date.now()); } catch { return false; }
  },[key]);
  const hidden = useSyncExternalStore(subscribe,snapshot,serverSnapshot);
  if (hidden || isSensitiveUpdatePath(pathname) || fields.length === 0) return null;
  return <aside className="mb-4 space-y-3 rounded-2xl border border-border bg-surface p-4" aria-label={l.profileReminderTitle}>
    <p className="font-bold">{l.profileReminderTitle}</p>
    <p className="text-sm text-foreground-muted">{l.profileReminderIntro} {fields.map(f => l[`profileReminderField_${f}`]).join(" · ")}.</p>
    <p className="text-xs text-foreground-muted">{l.profileReminderOptional}</p>
    <div className="flex flex-wrap gap-2">
      <Link href={`/${locale}/profile/edit`} className="inline-flex min-h-11 items-center rounded-xl bg-gold px-4 text-sm font-bold text-black">{l.profileReminderCta}</Link>
      <button type="button" className="min-h-11 rounded-xl border border-border px-4 text-sm" onClick={() => {
        dismissedInTab.set(key,Date.now()+PROFILE_REMINDER_DELAY_MS);
        try { localStorage.setItem(key,String(Date.now()+PROFILE_REMINDER_DELAY_MS)); } catch { /* tab-only fallback */ }
        window.dispatchEvent(new Event(LOCAL_EVENT));
      }}>{l.profileReminderLater}</button>
    </div>
  </aside>;
}
