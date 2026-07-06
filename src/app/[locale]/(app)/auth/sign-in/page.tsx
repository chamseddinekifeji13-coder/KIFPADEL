import type { Metadata } from "next";

import { notFound } from "next/navigation";

import { SignInPageContent } from "@/components/features/auth/sign-in-page-content";
import { ResendActivationEmailButton } from "@/components/features/auth/resend-activation-email-button";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { sanitizeAuthNextPath } from "@/lib/booking-paths";
import { parseReferrerIdParam } from "@/lib/referrals/referral-url";
import { isGoogleAuthEnabled } from "@/lib/auth/google-auth-enabled";

type SignInPageProps = Readonly<{
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; status?: string; next?: string; ref?: string }>;
}>;

export async function generateMetadata({ params }: SignInPageProps): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  const title = isEn ? "Sign in" : "Se connecter";
  const description = isEn
    ? "Sign in to your Kifpadel account to book courts and join open matches."
    : "Connectez-vous à votre compte Kifpadel pour réserver des terrains et rejoindre des matchs ouverts.";
  return {
    title,
    description,
    alternates: { canonical: `/${locale}/auth/sign-in` },
    robots: { index: false, follow: true },
    openGraph: { title, description, url: `/${locale}/auth/sign-in` },
  };
}

function resolveSignInError(
  error: string,
  dictionary: Awaited<ReturnType<typeof getDictionary>>,
): string {
  const auth = dictionary.auth;
  switch (error) {
    case "missing_fields":
      return auth.missingFieldsError;
    case "email_not_confirmed":
      return auth.emailNotConfirmedError;
    case "callback_failed":
      return auth.callbackFailedError;
    case "auth_config_error":
      return auth.authConfigError;
    case "google_oauth_not_configured":
      return auth.googleOAuthNotConfiguredError;
    case "rate_limited":
      return auth.rateLimitedError;
    case "auth_required":
      return dictionary.errors.authRequired;
    case "gmail_required":
      return auth.gmailRequiredError;
    default:
      return auth.invalidCredentialsError;
  }
}

export default async function SignInPage({ params, searchParams }: SignInPageProps) {
  const { locale } = await params;
  const { error, status, next, ref: refRaw } = await searchParams;
  if (!isLocale(locale)) notFound();
  const dictionary = await getDictionary(locale as Locale);
  const googleAuthEnabled = isGoogleAuthEnabled();
  const safeNext = sanitizeAuthNextPath(next, locale, `/${locale}/profile`);
  const referrerId = parseReferrerIdParam(refRaw);
  const signUpQuery = new URLSearchParams({ next: safeNext });
  if (referrerId) signUpQuery.set("ref", referrerId);
  const signUpHref = `/${locale}/auth/sign-up?${signUpQuery.toString()}`;
  const auth = dictionary.auth;

  const statusMessages = (
    <>
      {error ? (
        <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
          {resolveSignInError(error, dictionary)}
        </p>
      ) : null}

      {status === "check_email" ? (
        <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
          {auth.checkEmailInfo}
        </p>
      ) : null}

      {status === "email_confirmed" ? (
        <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
          {auth.emailConfirmedSignInHint}
        </p>
      ) : null}

      {status === "password_updated" ? (
        <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
          {auth.passwordUpdatedInfo}
        </p>
      ) : null}

      {error === "email_not_confirmed" ? (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <ResendActivationEmailButton
            locale={locale}
            label={auth.resendActivationCta}
            successLabel={auth.resendActivationSuccess}
            errorLabel={auth.resendActivationError}
          />
        </div>
      ) : null}
    </>
  );

  return (
    <SignInPageContent
      locale={locale}
      safeNext={safeNext}
      referrerId={referrerId}
      googleAuthEnabled={googleAuthEnabled}
      signUpHref={signUpHref}
      forgotPasswordHref={`/${locale}/auth/reset-password`}
      labels={{
        signInTitle: auth.signInTitle,
        signInSubtitle: auth.signInSubtitle,
        signInBenefit1: auth.signInBenefit1,
        signInBenefit2: auth.signInBenefit2,
        authBackHome: auth.authBackHome,
        signInWithGoogleCta: auth.signInWithGoogleCta,
        orEmailDivider: auth.orEmailDivider,
        emailLabel: auth.emailLabel,
        passwordLabel: auth.passwordLabel,
        signInCta: auth.signInCta,
        signInSubmitting: auth.signInSubmitting,
        forgotPasswordCta: auth.forgotPasswordCta,
        networkError: auth.authNetworkError,
        createAccountHint: auth.createAccountHint,
        createAccountCta: auth.createAccountCta,
      }}
      statusMessages={statusMessages}
    />
  );
}
