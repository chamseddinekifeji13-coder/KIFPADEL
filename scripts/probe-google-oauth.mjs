/**
 * Vérifie le flux Google OAuth direct (Kifpadel, sans redirect Supabase).
 * Usage: node scripts/probe-google-oauth.mjs [prod|local]
 */
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const mode = process.argv[2] === "local" ? "local" : "prod";
const envFile = mode === "local" ? ".env.local" : ".env.vercel.prod";

if (!existsSync(envFile)) {
  console.error(`Missing ${envFile}`);
  process.exit(1);
}

const env = {};
for (const line of readFileSync(envFile, "utf8").split("\n")) {
  const i = line.indexOf("=");
  if (i < 1 || line.startsWith("#")) continue;
  let v = line.slice(i + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  env[line.slice(0, i).trim()] = v;
}

const siteUrl = (env.NEXT_PUBLIC_SITE_URL ?? "https://www.kifpadel.tn").replace(/\/$/, "");
const googleFlag = env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED?.trim().toLowerCase();
const clientId = env.GOOGLE_OAUTH_CLIENT_ID?.trim();
const clientSecret = env.GOOGLE_OAUTH_CLIENT_SECRET?.trim();

console.log("=== Google OAuth direct probe ===");
console.log("mode:", mode);
console.log("site:", siteUrl);
console.log("NEXT_PUBLIC_GOOGLE_AUTH_ENABLED:", JSON.stringify(env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED ?? "(unset)"));
console.log("GOOGLE_OAUTH_CLIENT_ID:", clientId ? `${clientId.slice(0, 12)}…` : "(missing)");
console.log("GOOGLE_OAUTH_CLIENT_SECRET:", clientSecret ? "(set)" : "(missing)");
console.log("callback URI:", `${siteUrl}/api/oauth/google/callback`);

if (googleFlag !== "true" && googleFlag !== "1") {
  console.log("\nWARN: Google auth flag not enabled in env file.");
}

if (!clientId || !clientSecret) {
  console.log("\nFAIL: set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET on Vercel.");
  process.exit(1);
}

const res = await fetch(`${siteUrl}/api/oauth/google`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Accept: "application/json" },
  body: JSON.stringify({ locale: "fr" }),
  redirect: "manual",
});

const body = await res.json().catch(() => null);
console.log("\nPOST /api/oauth/google:", res.status, body?.ok ? "OK" : "FAIL");

if (!body?.ok || !body.url) {
  console.log("  error:", body?.error ?? "unknown");
  process.exit(1);
}

const authUrl = new URL(body.url);
console.log("  authorize host:", authUrl.host);
console.log("  client_id:", authUrl.searchParams.get("client_id"));
console.log("  redirect_uri:", authUrl.searchParams.get("redirect_uri"));

if (authUrl.host !== "accounts.google.com") {
  console.log("\nFAIL: expected accounts.google.com, got", authUrl.host);
  process.exit(1);
}

if (authUrl.searchParams.get("redirect_uri") !== `${siteUrl}/api/oauth/google/callback`) {
  console.log("\nFAIL: unexpected redirect_uri");
  process.exit(1);
}

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (supabaseUrl && anonKey) {
  const anon = createClient(supabaseUrl, anonKey);
  const methods = await anon.auth.signInWithIdToken;
  console.log("\nSupabase signInWithIdToken available:", typeof methods === "function");
}

console.log("\nManual test:");
console.log(`  1. Add redirect URI in Google Cloud: ${siteUrl}/api/oauth/google/callback`);
console.log(`  2. Open ${siteUrl}/fr/auth/sign-in`);
console.log("  3. Google screen should show www.kifpadel.tn (not supabase.co)");
