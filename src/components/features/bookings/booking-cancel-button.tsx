"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { cancelBookingParticipationAction } from "@/modules/bookings/actions";

type BookingCancelButtonProps = {
  locale: string;
  bookingId: string;
  labels: {
    cancelCta: string;
    cancelConfirm: string;
    cancelSubmitting: string;
    cancelSuccessRefunded: string;
    cancelSuccess: string;
    cancelDeadlineHint: string;
    cancelErrorGeneric: string;
  };
  errorByCode?: Partial<Record<string, string>>;
};

export function BookingCancelButton({
  locale,
  bookingId,
  labels,
  errorByCode = {},
}: BookingCancelButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const onCancel = () => {
    if (pending) return;
    if (!window.confirm(labels.cancelConfirm)) return;

    setMessage(null);
    startTransition(async () => {
      const result = await cancelBookingParticipationAction({ bookingId });
      if (!result.ok) {
        const text =
          errorByCode[result.code] ??
          result.error ??
          labels.cancelErrorGeneric;
        setMessage({ type: "err", text });
        return;
      }

      setMessage({
        type: "ok",
        text: result.refunded ? labels.cancelSuccessRefunded : labels.cancelSuccess,
      });
      router.refresh();
    });
  };

  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={pending}
        className="tap-target inline-flex min-h-[40px] w-full items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-[10px] font-black uppercase tracking-widest text-rose-200 touch-manipulation disabled:opacity-60"
      >
        {pending ? labels.cancelSubmitting : labels.cancelCta}
      </button>
      <p className="text-[10px] leading-relaxed text-[var(--foreground-muted)]">{labels.cancelDeadlineHint}</p>
      {message ? (
        <p
          className={`text-xs font-semibold ${message.type === "ok" ? "text-emerald-300" : "text-rose-300"}`}
          role="status"
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
