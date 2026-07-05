"use client";

import Link from "next/link";

import { AuthPageShell } from "@/components/features/auth/auth-page-shell";
import { GoogleSignInButton } from "@/components/features/auth/google-sign-in-button";
import { SignInForm } from "@/components/features/auth/sign-in-form";

type Props = {
  locale: string;
  safeNext: string;
  referrerId: string | null;
  googleAuthEnabled: boolean;
  signUpHref: string;
  forgotPasswordHref: string;
  labels: {
    signInTitle: string;
    signInSubtitle: string;
    signInBenefit1: string;
    signInBenefit2: string;
    authBackHome: string;
    signInWithGoogleCta: string;
    orEmailDivider: string;
    emailLabel: string;
    passwordLabel: string;
    signInCta: string;
    signInSubmitting: string;
    forgotPasswordCta: string;
    networkError: string;
    createAccountHint: string;
    createAccountCta: string;
  };
  statusMessages: React.ReactNode;
};

export function SignInPageContent({
  locale,
  safeNext,
  referrerId,
  googleAuthEnabled,
  signUpHref,
  forgotPasswordHref,
  labels,
  statusMessages,
}: Props) {
  return (
    <AuthPageShell
      locale={locale}
      title={labels.signInTitle}
      subtitle={labels.signInSubtitle}
      backHref={`/${locale}`}
      backLabel={labels.authBackHome}
      benefits={[labels.signInBenefit1, labels.signInBenefit2]}
      footer={
        <>
          <p>{labels.createAccountHint}</p>
          <Link
            href={signUpHref}
            className="mt-2 inline-block font-black uppercase tracking-widest text-[var(--gold)]"
          >
            {labels.createAccountCta}
          </Link>
        </>
      }
    >
      {statusMessages}
      <div className="space-y-4">
        {googleAuthEnabled ? (
          <>
            <GoogleSignInButton
              locale={locale}
              next={safeNext}
              ref={referrerId ?? undefined}
              label={labels.signInWithGoogleCta}
              variant="primary"
            />
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-[var(--border)]" />
              </div>
              <div className="relative flex justify-center text-[10px] font-bold uppercase tracking-widest">
                <span className="bg-[var(--surface)] px-3 text-[var(--foreground-muted)]">
                  {labels.orEmailDivider}
                </span>
              </div>
            </div>
          </>
        ) : null}
        <SignInForm
          locale={locale}
          safeNext={safeNext}
          forgotPasswordHref={forgotPasswordHref}
          labels={{
            emailLabel: labels.emailLabel,
            passwordLabel: labels.passwordLabel,
            signInCta: labels.signInCta,
            signInSubmitting: labels.signInSubmitting,
            forgotPasswordCta: labels.forgotPasswordCta,
            networkError: labels.networkError,
          }}
        />
      </div>
    </AuthPageShell>
  );
}
