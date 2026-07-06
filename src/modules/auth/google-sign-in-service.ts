import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { sanitizeAuthNextPath } from "@/lib/booking-paths";
import {
  AUTH_NEXT_COOKIE,
  AUTH_NEXT_COOKIE_MAX_AGE_SEC,
  buildAuthCallbackPath,
} from "@/lib/auth/auth-next-cookie";
import {
  buildGoogleAuthorizeUrl,
  buildGoogleOAuthCallbackUrl,
  getGoogleOAuthDirectConfig,
  GOOGLE_OAUTH_COOKIE_MAX_AGE_SEC,
  GOOGLE_OAUTH_LOCALE_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
} from "@/lib/auth/google-oauth-direct";
import { isGoogleAuthEnabled } from "@/lib/auth/google-auth-enabled";
import { REFERRAL_COOKIE, REFERRAL_COOKIE_MAX_AGE_SEC } from "@/lib/auth/referral-cookie";
import { resolveSiteOrigin } from "@/lib/auth/site-origin";
import { parseReferrerIdParam } from "@/lib/referrals/referral-url";

export type GoogleSignInInput = {
  locale: string;
  next?: string;
  ref?: string | null;
};

export type GoogleSignInResult =
  | { ok: true; url: string }
  | { ok: false; error: "auth_config_error" | "google_oauth_not_configured" };

async function setGoogleAuthCookies(input: {
  locale: string;
  next: string;
  referrerId: string | null;
}) {
  const cookieStore = await cookies();
  const secure = process.env.NODE_ENV === "production";

  cookieStore.set(AUTH_NEXT_COOKIE, input.next, {
    path: "/",
    maxAge: AUTH_NEXT_COOKIE_MAX_AGE_SEC,
    httpOnly: true,
    secure,
    sameSite: "lax",
  });

  if (input.referrerId) {
    cookieStore.set(REFERRAL_COOKIE, input.referrerId, {
      path: "/",
      maxAge: REFERRAL_COOKIE_MAX_AGE_SEC,
      httpOnly: true,
      secure,
      sameSite: "lax",
    });
  }
}

async function signInWithGoogleViaSupabaseHosted(
  supabase: SupabaseClient,
  input: GoogleSignInInput,
): Promise<GoogleSignInResult> {
  const locale = input.locale || "fr";
  const defaultNext = `/${locale}/onboarding`;
  const next = sanitizeAuthNextPath(input.next ?? "", locale, defaultNext);
  const referrerId = parseReferrerIdParam(input.ref ?? "");

  const origin = await resolveSiteOrigin();
  const redirectTo = new URL(buildAuthCallbackPath(locale), origin).toString();

  await setGoogleAuthCookies({ locale, next, referrerId });

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        access_type: "offline",
        prompt: "select_account",
      },
    },
  });

  if (error || !data.url) {
    console.error("[signInWithGoogleViaSupabaseHosted]", error?.message ?? "missing OAuth URL", {
      redirectTo,
    });
    return { ok: false, error: "auth_config_error" };
  }

  return { ok: true, url: data.url };
}

async function signInWithGoogleDirect(input: GoogleSignInInput): Promise<GoogleSignInResult> {
  const config = getGoogleOAuthDirectConfig();
  if (!config) {
    return { ok: false, error: "google_oauth_not_configured" };
  }

  const locale = input.locale || "fr";
  const defaultNext = `/${locale}/onboarding`;
  const next = sanitizeAuthNextPath(input.next ?? "", locale, defaultNext);
  const referrerId = parseReferrerIdParam(input.ref ?? "");

  const origin = await resolveSiteOrigin();
  const redirectUri = buildGoogleOAuthCallbackUrl(origin);
  const state = randomUUID();

  const cookieStore = await cookies();
  const secure = process.env.NODE_ENV === "production";

  await setGoogleAuthCookies({ locale, next, referrerId });

  cookieStore.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
    path: "/",
    maxAge: GOOGLE_OAUTH_COOKIE_MAX_AGE_SEC,
    httpOnly: true,
    secure,
    sameSite: "lax",
  });

  cookieStore.set(GOOGLE_OAUTH_LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: GOOGLE_OAUTH_COOKIE_MAX_AGE_SEC,
    httpOnly: true,
    secure,
    sameSite: "lax",
  });

  const url = buildGoogleAuthorizeUrl({
    clientId: config.clientId,
    redirectUri,
    state,
  });

  return { ok: true, url };
}

export async function signInWithGoogleViaSupabase(
  supabase: SupabaseClient,
  input: GoogleSignInInput,
): Promise<GoogleSignInResult> {
  if (!isGoogleAuthEnabled()) {
    return { ok: false, error: "google_oauth_not_configured" };
  }

  if (getGoogleOAuthDirectConfig()) {
    return signInWithGoogleDirect(input);
  }

  console.warn(
    "[signInWithGoogleViaSupabase] GOOGLE_OAUTH_CLIENT_ID/SECRET absents — repli OAuth Supabase",
  );
  return signInWithGoogleViaSupabaseHosted(supabase, input);
}
