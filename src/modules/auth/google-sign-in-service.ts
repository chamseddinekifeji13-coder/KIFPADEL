import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

import { sanitizeAuthNextPath } from "@/lib/booking-paths";
import {
  AUTH_NEXT_COOKIE,
  AUTH_NEXT_COOKIE_MAX_AGE_SEC,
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
  | { ok: false; error: "auth_config_error" };

export async function signInWithGoogleViaSupabase(
  _supabase: SupabaseClient,
  input: GoogleSignInInput,
): Promise<GoogleSignInResult> {
  if (!isGoogleAuthEnabled()) {
    return { ok: false, error: "auth_config_error" };
  }

  const config = getGoogleOAuthDirectConfig();
  if (!config) {
    console.error("[signInWithGoogleViaSupabase] missing GOOGLE_OAUTH_CLIENT_ID/SECRET");
    return { ok: false, error: "auth_config_error" };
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

  cookieStore.set(AUTH_NEXT_COOKIE, next, {
    path: "/",
    maxAge: AUTH_NEXT_COOKIE_MAX_AGE_SEC,
    httpOnly: true,
    secure,
    sameSite: "lax",
  });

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

  if (referrerId) {
    cookieStore.set(REFERRAL_COOKIE, referrerId, {
      path: "/",
      maxAge: REFERRAL_COOKIE_MAX_AGE_SEC,
      httpOnly: true,
      secure,
      sameSite: "lax",
    });
  }

  const url = buildGoogleAuthorizeUrl({
    clientId: config.clientId,
    redirectUri,
    state,
  });

  return { ok: true, url };
}
