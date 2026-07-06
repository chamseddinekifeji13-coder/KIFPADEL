"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Award, Clock, CheckCircle2, XCircle } from "lucide-react";

import { PLAYER_CATEGORIES } from "@/domain/rules/player-category";
import { playerCategoryFullLabel } from "@/domain/rules/player-category";
import { submitFederationLicenseAction } from "@/modules/federation-license/actions";
import type { FederationLicenseInfo } from "@/modules/federation-license/types";
import { cn } from "@/lib/utils/cn";

export type FederationLicensePanelLabels = {
  title: string;
  subtitle: string;
  verifiedBadge: string;
  pendingBadge: string;
  rejectedBadge: string;
  numberLabel: string;
  categoryLabel: string;
  numberPlaceholder: string;
  submitCta: string;
  submitting: string;
  pendingHint: string;
  verifiedHint: string;
  rejectedHint: string;
  resubmitHint: string;
};

function SubmitButton({ label, submittingLabel, disabled }: { label: string; submittingLabel: string; disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="w-full h-11 rounded-xl bg-[var(--gold)] text-white font-bold text-sm disabled:opacity-50"
    >
      {pending ? submittingLabel : label}
    </button>
  );
}

type FederationLicensePanelProps = {
  locale: string;
  license: FederationLicenseInfo;
  labels: FederationLicensePanelLabels;
  defaultCategory?: string;
  licenseError?: string | null;
  licenseSubmitted?: boolean;
};

const ERROR_MESSAGES: Record<string, string> = {
  LICENSE_IN_USE: "Ce numéro de licence est déjà validé sur un autre compte.",
  ALREADY_VERIFIED: "Votre licence est déjà validée.",
  INVALID_INPUT: "Numéro de licence invalide (4 caractères minimum).",
  INVALID_CATEGORY: "Catégorie invalide.",
};

export function FederationLicensePanel({
  locale,
  license,
  labels,
  defaultCategory = "p100",
  licenseError,
  licenseSubmitted,
}: FederationLicensePanelProps) {
  const [licenseNumber, setLicenseNumber] = useState(license.number ?? "");
  const [category, setCategory] = useState(license.category ?? defaultCategory);

  const canSubmit =
    license.status !== "verified" &&
    license.status !== "pending" &&
    licenseNumber.trim().length >= 4 &&
    category.length > 0;

  const statusBadge =
    license.status === "verified" ? (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-500/10 px-2.5 py-1 rounded-full">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {labels.verifiedBadge}
      </span>
    ) : license.status === "pending" ? (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 bg-amber-500/10 px-2.5 py-1 rounded-full">
        <Clock className="h-3.5 w-3.5" />
        {labels.pendingBadge}
      </span>
    ) : license.status === "rejected" ? (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-500/10 px-2.5 py-1 rounded-full">
        <XCircle className="h-3.5 w-3.5" />
        {labels.rejectedBadge}
      </span>
    ) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[var(--gold)]/10 flex items-center justify-center shrink-0">
            <Award className="h-5 w-5 text-[var(--gold)]" />
          </div>
          <div>
            <h3 className="font-bold text-foreground">{labels.title}</h3>
            <p className="text-xs text-foreground-muted">{labels.subtitle}</p>
          </div>
        </div>
        {statusBadge}
      </div>

      {licenseSubmitted ? (
        <p className="text-sm text-emerald-600 font-medium">{labels.pendingHint}</p>
      ) : null}

      {licenseError ? (
        <p className="text-sm text-rose-600 font-medium">
          {ERROR_MESSAGES[licenseError] ?? "Envoi impossible. Réessayez."}
        </p>
      ) : null}

      {license.status === "verified" ? (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-2 text-sm">
          <p>
            <span className="text-foreground-muted">{labels.numberLabel} : </span>
            <span className="font-bold text-foreground">{license.number}</span>
          </p>
          <p>
            <span className="text-foreground-muted">{labels.categoryLabel} : </span>
            <span className="font-bold text-foreground">
              {playerCategoryFullLabel(license.category)}
            </span>
          </p>
          <p className="text-xs text-foreground-muted">{labels.verifiedHint}</p>
        </div>
      ) : license.status === "pending" ? (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2 text-sm">
          <p>
            <span className="text-foreground-muted">{labels.numberLabel} : </span>
            <span className="font-bold text-foreground">{license.number}</span>
          </p>
          <p>
            <span className="text-foreground-muted">{labels.categoryLabel} : </span>
            <span className="font-bold text-foreground">
              {playerCategoryFullLabel(license.category)}
            </span>
          </p>
          <p className="text-xs text-foreground-muted">{labels.pendingHint}</p>
        </div>
      ) : (
        <form action={submitFederationLicenseAction} className="space-y-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="returnTo" value={`/${locale}/profile`} />

          {license.status === "rejected" && license.rejectionReason ? (
            <p className="text-xs text-rose-600 bg-rose-500/5 border border-rose-500/20 rounded-lg px-3 py-2">
              {labels.rejectedHint} {license.rejectionReason}
            </p>
          ) : null}

          {license.status === "rejected" ? (
            <p className="text-xs text-foreground-muted">{labels.resubmitHint}</p>
          ) : null}

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
              {labels.numberLabel}
            </label>
            <input
              name="licenseNumber"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder={labels.numberPlaceholder}
              className="w-full h-11 px-4 rounded-xl bg-[var(--background)] border border-[var(--border)] text-foreground"
              required
              minLength={4}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
              {labels.categoryLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PLAYER_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={cn(
                    "p-3 rounded-xl text-left text-sm transition-all border",
                    category === c.id
                      ? "border-[var(--gold)] bg-[var(--gold)]/10"
                      : "border-[var(--border)] bg-[var(--background)] hover:border-[var(--gold)]/30",
                  )}
                >
                  <span
                    className={cn(
                      "font-bold",
                      category === c.id ? "text-[var(--gold)]" : "text-foreground",
                    )}
                  >
                    {c.label}
                  </span>
                </button>
              ))}
            </div>
            <input type="hidden" name="category" value={category} />
          </div>

          <SubmitButton
            label={labels.submitCta}
            submittingLabel={labels.submitting}
            disabled={!canSubmit}
          />
        </form>
      )}
    </div>
  );
}
