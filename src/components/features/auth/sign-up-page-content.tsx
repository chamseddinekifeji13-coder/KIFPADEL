"use client";

import { useState } from "react";
import Link from "next/link";

import { AuthPageShell } from "@/components/features/auth/auth-page-shell";
import { SignUpWizard, type SignUpWizardLabels } from "@/components/features/auth/sign-up-wizard";

type Props = {
  locale: string;
  safeNext: string;
  referrerId: string | null;
  googleAuthEnabled: boolean;
  errorMessage: string | null;
  authQueryString: string;
  labels: SignUpWizardLabels & {
    signUpTitle: string;
    signUpSubtitle: string;
    signUpStepAccount: string;
    signUpStepProfile: string;
    signUpBenefit1: string;
    signUpBenefit2: string;
    signUpBenefit3: string;
    haveAccountHint: string;
    signInCta: string;
    authBackHome: string;
  };
};

export function SignUpPageContent({
  locale,
  safeNext,
  referrerId,
  googleAuthEnabled,
  errorMessage,
  authQueryString,
  labels,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);

  return (
    <AuthPageShell
      locale={locale}
      title={labels.signUpTitle}
      subtitle={labels.signUpSubtitle}
      step={step}
      totalSteps={2}
      stepLabels={[labels.signUpStepAccount, labels.signUpStepProfile]}
      backHref={`/${locale}`}
      backLabel={labels.authBackHome}
      benefits={[labels.signUpBenefit1, labels.signUpBenefit2, labels.signUpBenefit3]}
      footer={
        <>
          <p>{labels.haveAccountHint}</p>
          <Link
            href={`/${locale}/auth/sign-in${authQueryString}`}
            className="mt-2 inline-block font-black uppercase tracking-widest text-[var(--gold)]"
          >
            {labels.signInCta}
          </Link>
        </>
      }
    >
      {errorMessage ? (
        <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {errorMessage}
        </p>
      ) : null}
      <SignUpWizard
        locale={locale}
        safeNext={safeNext}
        referrerId={referrerId}
        googleAuthEnabled={googleAuthEnabled}
        labels={labels}
        onStepChange={setStep}
      />
    </AuthPageShell>
  );
}
