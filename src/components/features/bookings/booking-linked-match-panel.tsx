"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createMatchFromBookingAction } from "@/modules/matches/actions";

type Props = {
  locale: string;
  bookingId: string;
  linkedMatchId?: string | null;
  linkedMatchStatus?: string | null;
  labels: {
    createCta: string;
    viewCta: string;
    creating: string;
    hint: string;
    statusOpen: string;
    statusLocked: string;
    statusPlayed: string;
  };
};

function matchStatusLabel(status: string | null | undefined, labels: Props["labels"]): string {
  if (status === "locked") return labels.statusLocked;
  if (status === "played") return labels.statusPlayed;
  return labels.statusOpen;
}

export function BookingLinkedMatchPanel({
  locale,
  bookingId,
  linkedMatchId,
  linkedMatchStatus,
  labels,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (linkedMatchId) {
    return (
      <div className="mt-3 space-y-2 rounded-xl border border-sky-500/25 bg-sky-500/5 p-3">
        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
          {matchStatusLabel(linkedMatchStatus, labels)}
        </p>
        <Link
          href={`/${locale}/matches/${linkedMatchId}`}
          className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-[10px] font-black uppercase tracking-widest text-sky-100 hover:bg-sky-500/25 transition-colors"
        >
          {labels.viewCta}
        </Link>
      </div>
    );
  }

  const onCreate = () => {
    setError(null);
    startTransition(async () => {
      const res = await createMatchFromBookingAction({
        locale,
        bookingId,
        matchGenderType: "all",
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(
        `/${locale}/matches/${res.matchId}?${res.created ? "created=1&" : ""}fromBooking=1`,
      );
      router.refresh();
    });
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
      <p className="text-xs text-[var(--foreground-muted)] leading-relaxed">{labels.hint}</p>
      {error ? (
        <p role="alert" className="text-xs font-medium text-red-300">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        disabled={pending}
        onClick={onCreate}
        className="inline-flex min-h-[40px] w-full items-center justify-center rounded-xl bg-[var(--gold)] text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-50"
      >
        {pending ? labels.creating : labels.createCta}
      </button>
    </div>
  );
}
