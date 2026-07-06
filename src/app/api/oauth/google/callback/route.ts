import { NextResponse } from "next/server";

import { handleGoogleDirectOAuthCallback } from "@/modules/auth/google-oauth-callback-service";

export async function GET(request: Request) {
  return handleGoogleDirectOAuthCallback(request);
}
