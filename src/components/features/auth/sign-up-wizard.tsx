"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { GoogleSignInButton } from "@/components/features/auth/google-sign-in-button";
import type { SignUpErrorCode } from "@/modules/auth/sign-up-types";
import { normalizeSignupEmail, normalizeSignupPassword } from "@/lib/auth/normalize-signup-email";
import { sameOriginApiPath } from "@/lib/url/same-origin-api";
import { cn } from "@/lib/utils/cn";

export type SignUpWizardLabels = {
  signUpGoogleRecommended: string;
  signUpWithGoogleCta: string;
  signUpGoogleSecurityNote: string;
  orEmailSignUpDivider: string;
  phoneLabel: string;
  phoneSignupHint: string;
  displayNameLabel: string;
  displayNamePlaceholder: string;
  displayNameSignupHint: string;
  genderLabel: string;
  genderMale: string;
  genderFemale: string;
  genderSignupHint: string;
  emailLabel: string;
  passwordLabel: string;
  signUpCta: string;
  signUpSubmitting: string;
  signUpContinueCta: string;
  signUpBackCta: string;
  signUpStepAccountHint: string;
  signUpStepProfileHint: string;
  signUpTermsPrefix: string;
  signUpTermsLink: string;
  signUpTermsAnd: string;
  signUpTermsPrivacy: string;
  signUpFreeNote: string;
  networkError: string;
  errorByCode: Partial<Record<SignUpErrorCode, string>>;
};

type SignUpWizardProps = {
  locale: string;
  safeNext: string;
  referrerId?: string | null;
  googleAuthEnabled: boolean;
  labels: SignUpWizardLabels;
  onStepChange?: (step: 1 | 2) => void;
};

export function SignUpWizard({
  locale,
  safeNext,
  referrerId,
  googleAuthEnabled,
  labels,
  onStepChange,
}: SignUpWizardProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [pending, setPending] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [gender, setGender] = useState<"" | "male" | "female">("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [account, setAccount] = useState({ email: "", password: "" });
  const [profile, setProfile] = useState({ phone: "", displayName: "" });

  const goToStep = (next: 1 | 2) => {
    setStep(next);
    onStepChange?.(next);
    setClientError(null);
  };

  const onContinueToProfile = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = normalizeSignupEmail(String(formData.get("email") ?? ""));
    const password = normalizeSignupPassword(String(formData.get("password") ?? ""));

    if (!email || password.length < 8) {
      setClientError(labels.errorByCode.weak_password ?? labels.errorByCode.signup_failed ?? "Champs invalides.");
      return;
    }

    setAccount({ email, password });
    goToStep(2);
  };

  const onSubmitProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    if (!termsAccepted) {
      setClientError(labels.errorByCode.missing_fields ?? "Acceptez les conditions pour continuer.");
      return;
    }

    if (gender !== "male" && gender !== "female") {
      setClientError(labels.errorByCode.invalid_gender ?? "Genre requis.");
      return;
    }

    setPending(true);
    setClientError(null);

    const payload = {
      locale,
      next: safeNext,
      ref: referrerId ?? undefined,
      phone: profile.phone.trim(),
      displayName: profile.displayName.trim(),
      gender,
      email: account.email,
      password: account.password,
    };

    try {
      const response = await fetch(sameOriginApiPath("/api/register"), {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      });

      let result: { ok?: boolean; redirectTo?: string; error?: SignUpErrorCode; detail?: string } | null = null;
      if (response.headers.get("content-type")?.includes("application/json")) {
        result = await response.json();
      }

      if (result?.ok && result.redirectTo) {
        window.location.assign(result.redirectTo);
        return;
      }

      if (!result) {
        setClientError(labels.networkError);
        setPending(false);
        return;
      }

      const errorCode = result.error ?? "signup_failed";
      const message =
        result.detail?.trim() ||
        labels.errorByCode[errorCode] ||
        labels.errorByCode.signup_failed ||
        "Impossible de créer le compte.";
      setClientError(message);
      setPending(false);
    } catch (err) {
      console.error("[SignUpWizard]", err);
      setClientError(labels.networkError);
      setPending(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-center text-[10px] font-black uppercase tracking-[0.25em] text-[var(--gold)]">
        {labels.signUpFreeNote}
      </p>

      {clientError ? (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {clientError}
        </p>
      ) : null}

      {step === 1 ? (
        <div className="space-y-5">
          <p className="text-sm text-[var(--foreground-muted)]">{labels.signUpStepAccountHint}</p>

          {googleAuthEnabled ? (
            <>
              <p className="text-center text-[10px] font-black uppercase tracking-widest text-[var(--gold)]">
                {labels.signUpGoogleRecommended}
              </p>
              <GoogleSignInButton
                locale={locale}
                next={safeNext}
                ref={referrerId ?? undefined}
                label={labels.signUpWithGoogleCta}
                variant="primary"
              />
              <p className="text-center text-xs leading-relaxed text-[var(--foreground-muted)]">
                {labels.signUpGoogleSecurityNote}
              </p>
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-[var(--border)]" />
                </div>
                <div className="relative flex justify-center text-[10px] font-bold uppercase tracking-widest">
                  <span className="bg-[var(--surface)] px-3 text-[var(--foreground-muted)]">
                    {labels.orEmailSignUpDivider}
                  </span>
                </div>
              </div>
            </>
          ) : null}

          <form onSubmit={onContinueToProfile} className="space-y-4">
            <div className="space-y-1 text-left">
              <label htmlFor="email" className="text-[10px] font-black uppercase tracking-widest text-[var(--gold)] px-1">
                {labels.emailLabel}
              </label>
              <TextInput
                id="email"
                name="email"
                type="email"
                placeholder="vous@exemple.com"
                required
                defaultValue={account.email}
              />
            </div>
            <div className="space-y-1 text-left">
              <label htmlFor="password" className="text-[10px] font-black uppercase tracking-widest text-[var(--gold)] px-1">
                {labels.passwordLabel}
              </label>
              <TextInput
                id="password"
                name="password"
                type="password"
                placeholder="••••••••"
                required
                minLength={8}
                defaultValue={account.password}
              />
            </div>
            <Button type="submit" className="w-full min-h-12 touch-manipulation">
              {labels.signUpContinueCta}
            </Button>
          </form>
        </div>
      ) : (
        <form onSubmit={onSubmitProfile} className="space-y-4">
          <p className="text-sm text-[var(--foreground-muted)]">{labels.signUpStepProfileHint}</p>

          <div className="space-y-1 text-left">
            <label htmlFor="phone" className="text-[10px] font-black uppercase tracking-widest text-[var(--gold)] px-1">
              {labels.phoneLabel}
            </label>
            <TextInput
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              placeholder="22 123 456"
              required
              minLength={8}
              value={profile.phone}
              onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
            />
            <p className="text-[11px] text-[var(--foreground-muted)]">{labels.phoneSignupHint}</p>
          </div>

          <div className="space-y-2 text-left">
            <span className="text-[10px] font-black uppercase tracking-widest text-[var(--gold)] px-1">
              {labels.genderLabel}
            </span>
            <div className="grid grid-cols-2 gap-3">
              {(["male", "female"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setGender(value)}
                  className={cn(
                    "tap-target min-h-12 rounded-2xl border-2 px-4 text-sm font-bold transition-colors touch-manipulation",
                    gender === value
                      ? "border-[var(--gold)] bg-[var(--gold)]/15 text-[var(--gold)]"
                      : "border-[var(--border)] bg-[var(--surface-elevated)] text-foreground hover:border-[var(--gold)]/40",
                  )}
                >
                  {value === "male" ? labels.genderMale : labels.genderFemale}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--foreground-muted)]">{labels.genderSignupHint}</p>
          </div>

          <div className="space-y-1 text-left">
            <label htmlFor="displayName" className="text-[10px] font-black uppercase tracking-widest text-[var(--gold)] px-1">
              {labels.displayNameLabel}
            </label>
            <TextInput
              id="displayName"
              name="displayName"
              type="text"
              placeholder={labels.displayNamePlaceholder}
              minLength={2}
              maxLength={60}
              value={profile.displayName}
              onChange={(e) => setProfile((p) => ({ ...p, displayName: e.target.value }))}
            />
            <p className="text-[11px] text-[var(--foreground-muted)]">{labels.displayNameSignupHint}</p>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-black/20 p-3 text-left text-xs text-[var(--foreground-muted)]">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--gold)]"
            />
            <span>
              {labels.signUpTermsPrefix}{" "}
              <Link href={`/${locale}/legal/charte-club`} className="font-bold text-[var(--gold)] underline">
                {labels.signUpTermsLink}
              </Link>{" "}
              {labels.signUpTermsAnd}{" "}
              <Link href={`/${locale}/legal/confidentialite-club`} className="font-bold text-[var(--gold)] underline">
                {labels.signUpTermsPrivacy}
              </Link>
              .
            </span>
          </label>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => goToStep(1)}
              disabled={pending}
              className="tap-target inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-[var(--border)] text-sm font-bold text-foreground touch-manipulation"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              {labels.signUpBackCta}
            </button>
            <Button type="submit" className="min-h-12 flex-[2] touch-manipulation" disabled={pending}>
              {pending ? labels.signUpSubmitting : labels.signUpCta}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
