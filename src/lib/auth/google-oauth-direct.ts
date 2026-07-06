import { timingSafeEqual } from "node:crypto";

export const GOOGLE_OAUTH_STATE_COOKIE = "kif_google_oauth_state";
export const GOOGLE_OAUTH_LOCALE_COOKIE = "kif_google_oauth_locale";
export const GOOGLE_OAUTH_COOKIE_MAX_AGE_SEC = 600;

export const GOOGLE_OAUTH_CALLBACK_PATH = "/api/oauth/google/callback";

export type GoogleOAuthDirectConfig = {
  clientId: string;
  clientSecret: string;
};

export type GoogleTokenResponse = {
  id_token?: string;
  access_token?: string;
  error?: string;
  error_description?: string;
};

export function getGoogleOAuthDirectConfig(): GoogleOAuthDirectConfig | null {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return null;
  }

  return { clientId, clientSecret };
}

export function isGoogleDirectOAuthConfigured(): boolean {
  return getGoogleOAuthDirectConfig() !== null;
}

export function buildGoogleOAuthCallbackUrl(origin: string): string {
  return new URL(GOOGLE_OAUTH_CALLBACK_PATH, origin.replace(/\/$/, "")).toString();
}

export function buildGoogleAuthorizeUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", input.state);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export function isMatchingOAuthState(received: string | null, expected: string | undefined): boolean {
  if (!received || !expected) {
    return false;
  }

  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }

  return timingSafeEqual(a, b);
}

export async function exchangeGoogleAuthCode(input: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    redirect_uri: input.redirectUri,
    grant_type: "authorization_code",
  });

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body,
    cache: "no-store",
  });

  const payload = (await response.json()) as GoogleTokenResponse;
  if (!response.ok) {
    console.warn(
      "[exchangeGoogleAuthCode]",
      payload.error ?? response.status,
      payload.error_description ?? "",
    );
  }

  return payload;
}
