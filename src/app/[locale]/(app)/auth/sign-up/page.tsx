import type { Metadata } from "next";

import { notFound } from "next/navigation";

import { SignUpPageContent } from "@/components/features/auth/sign-up-page-content";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale, type Locale } from "@/i18n/config";
import { sanitizeAuthNextPath } from "@/lib/booking-paths";
import { parseReferrerIdParam } from "@/lib/referrals/referral-url";
import { isGoogleAuthEnabled } from "@/lib/auth/google-auth-enabled";

type SignUpPageProps = Readonly<{
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string; error_detail?: string; next?: string; ref?: string }>;
}>;

export async function generateMetadata({ params }: SignUpPageProps): Promise<Metadata> {
  const { locale } = await params;
  const isEn = locale === "en";
  const title = isEn ? "Create your account" : "Créer un compte";
  const description = isEn
    ? "Create a free Kifpadel account to book padel courts and meet players in Tunisia."
    : "Créez gratuitement votre compte Kifpadel pour réserver des terrains et rencontrer des joueurs en Tunisie.";
  return {
    title,
    description,
    alternates: { canonical: `/${locale}/auth/sign-up` },
    robots: { index: false, follow: true },
    openGraph: { title, description, url: `/${locale}/auth/sign-up` },
  };
}

function resolveSignUpError(
  error: string | undefined,
  dictionary: Awaited<ReturnType<typeof getDictionary>>,
) {
  if (!error) return null;
  const auth = dictionary.auth;
  switch (error) {
    case "missing_fields":
      return auth.missingFieldsError;
    case "user_exists":
      return auth.userExistsError;
    case "invalid_redirect_url":
      return auth.invalidRedirectUrlError;
    case "invalid_phone":
      return auth.invalidPhoneError;
    case "invalid_gender":
      return auth.invalidGenderError;
    case "phone_in_use":
      return auth.phoneInUseError;
    case "profile_trigger_error":
      return auth.profileTriggerError;
    case "auth_config_error":
      return auth.authConfigError;
    case "rate_limited":
      return auth.rateLimitedError;
    case "weak_password":
      return auth.weakPasswordError;
    case "invalid_email":
      return auth.invalidEmailError;
    case "bot_protection":
      return auth.botProtectionError;
    case "service_unavailable":
      return auth.serviceUnavailableError;
    default:
      return auth.signUpFailedError;
  }
}

export default async function SignUpPage({ params, searchParams }: SignUpPageProps) {
  const { locale } = await params;
  const { error, error_detail: errorDetail, next, ref: refRaw } = await searchParams;
  if (!isLocale(locale)) notFound();
  const dictionary = await getDictionary(locale as Locale);
  const errorMessage =
    errorDetail?.trim() ||
    resolveSignUpError(error, dictionary);
  const safeNext = sanitizeAuthNextPath(next, locale, `/${locale}/onboarding`);
  const referrerId = parseReferrerIdParam(refRaw);
  const authQuery = new URLSearchParams({ next: safeNext });
  if (referrerId) authQuery.set("ref", referrerId);
  const authQueryString = `?${authQuery.toString()}`;
  const googleAuthEnabled = isGoogleAuthEnabled();
  const auth = dictionary.auth;

  return (
    <SignUpPageContent
      locale={locale}
      safeNext={safeNext}
      referrerId={referrerId}
      googleAuthEnabled={googleAuthEnabled}
      errorMessage={errorMessage}
      authQueryString={authQueryString}
      labels={{
        signUpTitle: auth.signUpTitle,
        signUpSubtitle: auth.signUpSubtitle,
        signUpStepAccount: auth.signUpStepAccount,
        signUpStepProfile: auth.signUpStepProfile,
        signUpBenefit1: auth.signUpBenefit1,
        signUpBenefit2: auth.signUpBenefit2,
        signUpBenefit3: auth.signUpBenefit3,
        haveAccountHint: auth.haveAccountHint,
        signInCta: auth.signInCta,
        authBackHome: auth.authBackHome,
        signUpGoogleRecommended: auth.signUpGoogleRecommended,
        signUpWithGoogleCta: auth.signUpWithGoogleCta,
        signUpGoogleSecurityNote: auth.signUpGoogleSecurityNote,
        orEmailSignUpDivider: auth.orEmailSignUpDivider,
        phoneLabel: auth.phoneLabel,
        phoneSignupHint: auth.phoneSignupHint,
        displayNameLabel: auth.displayNameLabel,
        displayNamePlaceholder: auth.displayNamePlaceholder,
        displayNameSignupHint: auth.displayNameSignupHint,
        genderLabel: auth.genderLabel,
        genderMale: auth.genderMale,
        genderFemale: auth.genderFemale,
        genderSignupHint: auth.genderSignupHint,
        emailLabel: auth.emailLabel,
        passwordLabel: auth.passwordLabel,
        signUpCta: auth.signUpCta,
        signUpSubmitting: auth.signUpSubmitting,
        signUpContinueCta: auth.signUpContinueCta,
        signUpBackCta: auth.signUpBackCta,
        signUpStepAccountHint: auth.signUpStepAccountHint,
        signUpStepProfileHint: auth.signUpStepProfileHint,
        signUpTermsPrefix: auth.signUpTermsPrefix,
        signUpTermsLink: auth.signUpTermsLink,
        signUpTermsAnd: auth.signUpTermsAnd,
        signUpTermsPrivacy: auth.signUpTermsPrivacy,
        signUpFreeNote: auth.signUpFreeNote,
        networkError: auth.authNetworkError,
        errorByCode: {
          missing_fields: auth.missingFieldsError,
          user_exists: auth.userExistsError,
          invalid_redirect_url: auth.invalidRedirectUrlError,
          invalid_phone: auth.invalidPhoneError,
          invalid_gender: auth.invalidGenderError,
          phone_in_use: auth.phoneInUseError,
          profile_trigger_error: auth.profileTriggerError,
          auth_config_error: auth.authConfigError,
          rate_limited: auth.rateLimitedError,
          weak_password: auth.weakPasswordError,
          invalid_email: auth.invalidEmailError,
          bot_protection: auth.botProtectionError,
          service_unavailable: auth.serviceUnavailableError,
          signup_failed: auth.signUpFailedError,
        },
      }}
    />
  );
}
