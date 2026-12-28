import { NextResponse } from "next/server";
import { createSupabaseRouteApiClient } from "@/lib/supabase/route-api";
import { messagingError, parseMessagingWrite, validCursor } from "@/modules/messaging/validation";
import { isUuidString } from "@/lib/uuid-utils";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return handle(request, false);
}
export async function POST(request: Request) {
  // Cookies authenticate the session. Reject cross-site writes in addition to SameSite cookies.
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    return NextResponse.json({ error: "MSG_FORBIDDEN" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  return handle(request, true);
}
async function handle(request: Request, write: boolean) {
  const { supabase, attachCookies } = await createSupabaseRouteApiClient();
  const respond = (data: unknown, status = 200) => attachCookies(NextResponse.json(data, {
    status, headers: { "Cache-Control": "private, no-store", "Vary": "Cookie" },
  }));
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return respond({ error: "MSG_AUTH" }, 401);
  try {
    let data: unknown;
    let error: { message: string } | null;
    if (write) {
      // Reject large inputs before parsing JSON; also bound the actual decoded body.
      if (Number(request.headers.get("content-length")) > 16000) return respond({ error: "MSG_INVALID" }, 413);
      const reader = request.body?.getReader();
      if (!reader) return respond({ error: "MSG_INVALID" }, 400);
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 16000) { await reader.cancel(); return respond({ error: "MSG_INVALID" }, 413); }
        chunks.push(part.value);
      }
      const buffer = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
      const text = new TextDecoder().decode(buffer);
      let raw: unknown;
      try { raw = JSON.parse(text); } catch { return respond({ error: "MSG_INVALID" }, 400); }
      const input = parseMessagingWrite(raw);
      if (!input) return respond({ error: "MSG_INVALID" }, 400);
      ({ data, error } = await supabase.rpc("messaging_write", input));
    } else {
      const sp = new URL(request.url).searchParams;
      const op = sp.get("op") ?? "inbox";
      const id = sp.get("id");
      const before = sp.get("before");
      if (!["badge","inbox","messages","people","blocks","reports"].includes(op) ||
          (id !== null && !isUuidString(id)) || (op === "messages" && !id) ||
          (before !== null && !validCursor(before))) return respond({ error: "MSG_INVALID" }, 400);
      ({ data, error } = await supabase.rpc("messaging_read", {
        p_op: op, p_id: id, p_query: (sp.get("q") ?? "").slice(0,80), p_before: before,
      }));
    }
    if (error) {
      const code = messagingError(error.message);
      return respond({ error: code }, code === "MSG_AUTH" ? 401 : code === "MSG_FORBIDDEN" ? 403 : code === "MSG_RATE" ? 429 : code === "MSG_UNAVAILABLE" ? 503 : 422);
    }
    return respond({ data, userId: user.id });
  } catch {
    // Never log message bodies or report snapshots.
    return respond({ error: "MSG_UNAVAILABLE" }, 503);
  }
}
