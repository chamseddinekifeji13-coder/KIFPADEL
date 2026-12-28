import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
/** A public build identifier only: no environment values or user/session data. */
export function GET() {
  return NextResponse.json({ version: process.env.NEXT_PUBLIC_APP_BUILD_ID }, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
