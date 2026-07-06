"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import type { Locale } from "@/i18n/config";
import { updateCourtLabelAction } from "@/modules/clubs/actions/update-court-label";

type CourtLabelEditorProps = {
  locale: Locale;
  clubId: string;
  courtId: string;
  initialLabel: string;
  labelFieldAria: string;
  saveCta: string;
  savingCta: string;
  savedCta: string;
};

export function CourtLabelEditor({
  locale,
  clubId,
  courtId,
  initialLabel,
  labelFieldAria,
  saveCta,
  savingCta,
  savedCta,
}: CourtLabelEditorProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialLabel);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setValue(initialLabel);
  }, [initialLabel]);

  const trimmed = value.trim();
  const unchanged = trimmed === initialLabel.trim();

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (pending || unchanged || trimmed.length === 0) {
      return;
    }

    setPending(true);
    setError(null);
    setSaved(false);

    const formData = new FormData();
    formData.set("locale", locale);
    formData.set("club_id", clubId);
    formData.set("court_id", courtId);
    formData.set("label", trimmed);

    const result = await updateCourtLabelAction(formData);

    setPending(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setSaved(true);
    router.refresh();
    window.setTimeout(() => setSaved(false), 3000);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-2 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
      <div className="min-w-0 flex-1">
        <label className="sr-only" htmlFor={`court-label-${courtId}`}>
          {labelFieldAria}
        </label>
        <input
          id={`court-label-${courtId}`}
          name="label"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setSaved(false);
          }}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm font-medium text-foreground outline-none ring-[var(--gold)] focus:ring-1"
          placeholder={labelFieldAria}
          maxLength={120}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `court-label-err-${courtId}` : undefined}
        />
        {error ? (
          <p id={`court-label-err-${courtId}`} className="mt-1.5 text-xs text-[var(--danger)]">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p className="mt-1.5 flex items-center gap-1 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {savedCta}
          </p>
        ) : null}
      </div>
      <button
        type="submit"
        disabled={pending || unchanged || trimmed.length === 0}
        className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-[var(--gold)] px-4 text-xs font-bold text-white transition-colors hover:bg-[var(--gold-dark)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? (
          <>
            <Loader2 className="mr-2 h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
            {savingCta}
          </>
        ) : (
          saveCta
        )}
      </button>
    </form>
  );
}
