import { Award } from "lucide-react";

import { PLAYER_CATEGORIES } from "@/domain/rules/player-category";
import {
  clubApproveFederationLicenseAction,
  clubRejectFederationLicenseAction,
} from "@/modules/clubs/actions/federation-license";
import type { PendingClubFederationLicense } from "@/modules/federation-license/club-repository";

type ClubFederationLicenseQueueProps = {
  locale: string;
  clubId: string;
  pending: PendingClubFederationLicense[];
  labels: {
    title: string;
    subtitle: string;
    empty: string;
    licenseNumber: string;
    category: string;
    submittedAt: string;
    approve: string;
    reject: string;
    rejectPlaceholder: string;
    confirmCategory: string;
  };
};

const inputClassName =
  "w-full h-10 px-3 rounded-xl bg-[var(--background)] border border-[var(--border)] text-foreground text-sm";

const textareaClassName =
  "w-full min-h-[72px] px-3 py-2 rounded-xl bg-[var(--background)] border border-[var(--border)] text-foreground text-sm resize-y";

export function ClubFederationLicenseQueue({
  locale,
  clubId,
  pending,
  labels,
}: ClubFederationLicenseQueueProps) {
  if (pending.length === 0) {
    return (
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Award className="h-5 w-5 text-amber-500" />
          </div>
          <div>
            <h2 className="font-bold text-white">{labels.title}</h2>
            <p className="text-xs text-[var(--foreground-muted)]">{labels.subtitle}</p>
          </div>
        </div>
        <p className="text-sm text-[var(--foreground-muted)]">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-amber-500/15 flex items-center justify-center">
          <Award className="h-5 w-5 text-amber-500" />
        </div>
        <div>
          <h2 className="font-bold text-white">{labels.title}</h2>
          <p className="text-xs text-[var(--foreground-muted)]">{labels.subtitle}</p>
        </div>
        <span className="ml-auto text-xs font-bold text-amber-600 bg-amber-500/15 px-2.5 py-1 rounded-full">
          {pending.length}
        </span>
      </div>

      <div className="space-y-4">
        {pending.map((item) => (
          <article
            key={item.playerId}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-4"
          >
            <div className="space-y-1">
              <p className="font-bold text-white">{item.displayName}</p>
              <p className="text-sm text-[var(--foreground-muted)]">
                {labels.licenseNumber} : <span className="text-foreground font-medium">{item.licenseNumber}</span>
              </p>
              <p className="text-sm text-[var(--foreground-muted)]">
                {labels.category} : <span className="text-foreground font-medium">{item.categoryLabel}</span>
              </p>
              {item.submittedAt ? (
                <p className="text-xs text-[var(--foreground-muted)]">
                  {labels.submittedAt}{" "}
                  {new Date(item.submittedAt).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR")}
                </p>
              ) : null}
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <form action={clubApproveFederationLicenseAction} className="space-y-2">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="club_id" value={clubId} />
                <input type="hidden" name="player_id" value={item.playerId} />
                <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--foreground-muted)]">
                  {labels.confirmCategory}
                </label>
                <select name="category" defaultValue={item.category} className={inputClassName}>
                  {PLAYER_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label} · {c.description}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700"
                >
                  {labels.approve}
                </button>
              </form>

              <form action={clubRejectFederationLicenseAction} className="space-y-2">
                <input type="hidden" name="locale" value={locale} />
                <input type="hidden" name="club_id" value={clubId} />
                <input type="hidden" name="player_id" value={item.playerId} />
                <textarea
                  name="reason"
                  required
                  placeholder={labels.rejectPlaceholder}
                  className={textareaClassName}
                />
                <button
                  type="submit"
                  className="w-full h-10 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700"
                >
                  {labels.reject}
                </button>
              </form>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
