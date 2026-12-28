import { isUuidString } from "@/lib/uuid-utils";

export function validCursor(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,19}$/.test(value) && BigInt(value) <= BigInt("9223372036854775807");
}
export function parseMessagingWrite(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const x = raw as Record<string, unknown>;
  const op = x.op;
  if (typeof op !== "string" || !["direct","reply","announce","read","block","unblock","report","resolve"].includes(op)) return null;
  const target = x.target == null ? null : typeof x.target === "string" && isUuidString(x.target) ? x.target : undefined;
  const key = x.key == null ? null : typeof x.key === "string" && isUuidString(x.key) ? x.key : undefined;
  const body = typeof x.body === "string" ? x.body.trim() : "";
  const scope = typeof x.scope === "string" ? x.scope : null;
  const cursor = x.cursor == null ? null : validCursor(x.cursor) ? x.cursor : undefined;
  if (target === undefined || key === undefined || cursor === undefined) return null;
  if (["direct","reply","read","block","unblock","resolve"].includes(op) && !target) return null;
  if (["direct","reply","announce"].includes(op) && (!key || body.length < 1 || body.length > 2000)) return null;
  if (op === "announce" && (!scope || !["all","admins","players","club"].includes(scope) || (scope === "club" && !target))) return null;
  if (op === "read" && cursor === null) return null;
  if (op === "report" && (cursor === null || body.length < 3 || body.length > 500)) return null;
  return { p_op: op, p_target: target, p_body: body, p_key: key, p_scope: scope, p_cursor: cursor };
}

export function messagingError(message: string): string {
  return ["MSG_AUTH","MSG_FORBIDDEN","MSG_INVALID","MSG_RATE","MSG_BLOCKED"].find(code => message.includes(code)) ?? "MSG_UNAVAILABLE";
}
