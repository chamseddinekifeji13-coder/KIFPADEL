import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { sanitizeAuthNextPath } from "@/lib/booking-paths";
import { AUTH_NEXT_COOKIE } from "@/lib/auth/auth-next-cookie";
import {
  buildGoogleOAuthCallbackUrl,
  exchangeGoogleAuthCode,
  getGoogleOAuthDirectConfig,
  GOOGLE_OAUTH_LOCALE_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
  isMatchingOAuthState,
} from "@/lib/auth/google-oauth-direct";
import { REFERRAL_COOKIE } from "@/lib/auth/referral-cookie";
import { resolveSiteOrigin } from "@/lib/auth/site-origin";
import { createSupabaseOAuthRouteHandlerClient } from "@/lib/supabase/route-handler";
import { applyReferrerToProfile } from "@/modules/referrals/apply-referrer";

function signInErrorRedirect(requestUrl: URL, locale: string) {
  return new URL(`/${locale}/auth/sign-in?error=callback_failed`, requestUrl);
}

export async function handleGoogleDirectOAuthCallback(request: Request): Promise<NextResponse> {
  const requestUrl = new URL(request.url);
  const cookieStore = await cookies();

  const locale = cookieStore.get(GOOGLE_OAUTH_LOCALE_COOKIE)?.value?.trim() || "fr";
  const expectedState = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const receivedState = requestUrl.searchParams.get("state");
  const oauthError = requestUrl.searchParams.get("error");
  const code = requestUrl.searchParams.get("code");

  cookieStore.delete(GOOGLE_OAUTH_STATE_COOKIE);
  cookieStore.delete(GOOGLE_OAUTH_LOCALE_COOKIE);

  const signInErrorUrl = signInErrorRedirect(requestUrl, locale);

  if (oauthError) {
    console.error(
      "[google/callback] provider error:",
      oauthError,
      requestUrl.searchParams.get("error_description"),
    );
    return NextResponse.redirect(signInErrorUrl);
  }

  if (!code || !isMatchingOAuthState(receivedState, expectedState)) {
    console.error("[google/callback] invalid state or missing code");
    return NextResponse.redirect(signInErrorUrl);
  }

  const config = getGoogleOAuthDirectConfig();
  if (!config) {
    console.error("[google/callback] missing GOOGLE_OAUTH_CLIENT_ID/SECRET");
    return NextResponse.redirect(signInErrorUrl);
  }

  const origin = await resolveSiteOrigin();
  const redirectUri = buildGoogleOAuthCallbackUrl(origin);
  const tokens = await exchangeGoogleAuthCode({
    code,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri,
  });

  if (!tokens.id_token) {
    console.error("[google/callback] token exchange failed", tokens.error, tokens.error_description);
    return NextResponse.redirect(signInErrorUrl);
  }

  const nextFromCookie = cookieStore.get(AUTH_NEXT_COOKIE)?.value;
  if (nextFromCookie) {
    cookieStore.delete(AUTH_NEXT_COOKIE);
  }
  const referralFromCookie = cookieStore.get(REFERRAL_COOKIE)?.value;
  if (referralFromCookie) {
    cookieStore.delete(REFERRAL_COOKIE);
  }

  const next = sanitizeAuthNextPath(nextFromCookie ?? "", locale, `/${locale}/onboarding`);
  const successUrl = new URL(next, requestUrl);
  const { supabase, response } = await createSupabaseOAuthRouteHandlerClient(successUrl);

  const { error: signInError } = await supabase.auth.signInWithIdToken({
    provider: "google",
    token: tokens.id_token,
    ...(tokens.access_token ? { access_token: tokens.access_token } : {}),
  });

  if (signInError) {
    console.error("[google/callback] signInWithIdToken:", signInError.message);
    return NextResponse.redirect(signInErrorUrl);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && referralFromCookie) {
    await applyReferrerToProfile(user.id, referralFromCookie);
  }

  return response;
}
