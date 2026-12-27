"use client";

import { useActionState, useId, useState } from "react";

import { adminInputClassName, adminTextareaClassName } from "@/components/features/admin/admin-form-styles";
import { adminRequestPhoneCorrectionAction } from "@/modules/admin/actions/phone-correction";
import { PHONE_CORRECTION_MAX_LENGTH, type PhoneCorrectionKind, type PhoneCorrectionState } from "@/modules/admin/phone-correction";

export function AdminPhoneCorrectionForm({ locale, playerId, hasPhone, hasEmail, labels }: {
  locale: string;
  playerId: string;
  hasPhone: boolean;
  hasEmail: boolean;
  labels: Record<string, string>;
}) {
  const id = useId();
  const [kind, setKind] = useState<PhoneCorrectionKind>(hasPhone ? "incorrect" : "missing");
  const [message, setMessage] = useState(hasPhone ? labels.phoneCorrectionIncorrectMessage : labels.phoneCorrectionMissingMessage);
  const [state, action, pending] = useActionState<PhoneCorrectionState, FormData>(
    adminRequestPhoneCorrectionAction, { status: "idle" },
  );
  const disabled = pending || !hasEmail || state.status === "sent";

  return (
    <details className="rounded-xl border border-sky-200 bg-sky-50 p-3">
      <summary className="cursor-pointer text-sm font-bold text-sky-900">{labels.phoneCorrectionTitle}</summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="player_id" value={playerId} />
        <p className="text-xs text-slate-600">{labels.phoneCorrectionHint}</p>
        <div>
          <label htmlFor={`${id}-kind`} className="text-xs font-bold text-slate-700">{labels.phoneCorrectionTemplate}</label>
          <select id={`${id}-kind`} name="kind" value={kind} disabled={disabled} className={adminInputClassName}
            onChange={(event) => {
              const next = event.target.value as PhoneCorrectionKind;
              setKind(next);
              setMessage(next === "missing" ? labels.phoneCorrectionMissingMessage : labels.phoneCorrectionIncorrectMessage);
            }}>
            <option value="missing">{labels.phoneCorrectionMissing}</option>
            <option value="incorrect">{labels.phoneCorrectionIncorrect}</option>
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-message`} className="text-xs font-bold text-slate-700">{labels.phoneCorrectionMessage}</label>
          <textarea id={`${id}-message`} name="message" value={message} onChange={(event) => setMessage(event.target.value)}
            required minLength={3} maxLength={PHONE_CORRECTION_MAX_LENGTH} rows={5} disabled={disabled} className={adminTextareaClassName} />
        </div>
        {!hasEmail ? <p className="text-xs text-amber-800">{labels.phoneCorrectionNoEmail}</p> : null}
        <p role="status" aria-live="polite" className={`text-xs ${state.status === "error" ? "text-red-800" : "text-sky-900"}`}>
          {state.code ? labels[`phoneCorrectionResult_${state.code}`] : ""}
        </p>
        <button type="submit" disabled={disabled} className="min-h-10 w-full rounded-lg bg-sky-800 px-3 py-2 text-sm font-bold text-white hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-50">
          {pending ? labels.phoneCorrectionSending : labels.phoneCorrectionSend}
        </button>
      </form>
    </details>
  );
}
