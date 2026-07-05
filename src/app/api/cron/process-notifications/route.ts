import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  processNotificationOutbox,
  type ProcessNotificationOutboxResult,
} from "@/modules/notifications/alert-outbox";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const auth = request.headers.get("authorization")?.trim() ?? "";
  return auth === `Bearer ${secret}`;
}

async function runProcessor(): Promise<ProcessNotificationOutboxResult> {
  return processNotificationOutbox(50);
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const result = await runProcessor();
  return NextResponse.json({ ok: true, ...result });
}

export async function POST(request: Request) {
  return GET(request);
}
